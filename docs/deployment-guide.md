# Guide de Déploiement - Système RAG Éducatif

## Prérequis

### Infrastructure Minimale
- **CPU**: 8 cores minimum (16 recommandé)
- **RAM**: 32 GB minimum (64 GB recommandé)
- **Stockage**: 500 GB SSD (1 TB recommandé)
- **GPU**: NVIDIA T4 ou supérieur (pour embeddings)
- **Réseau**: 1 Gbps minimum

### Logiciels Requis
- Docker 24.0+
- Kubernetes 1.28+
- Helm 3.12+
- Python 3.11+
- Node.js 20+
- PostgreSQL 15+
- Redis 7+

## 1. Déploiement Local (Development)

### Étape 1: Cloner le Repository
```bash
git clone https://github.com/education-sn/rag-system.git
cd rag-system
```

### Étape 2: Configuration Environment
```bash
cp .env.example .env
```

Éditer `.env`:
```env
# API Keys
OPENAI_API_KEY=sk-...
CHROMA_API_KEY=...

# Database
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=education_rag
POSTGRES_USER=admin
POSTGRES_PASSWORD=secure_password

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=redis_password

# ChromaDB
CHROMA_HOST=localhost
CHROMA_PORT=8000
CHROMA_COLLECTION=curriculum

# Application
APP_ENV=development
APP_PORT=8080
APP_SECRET_KEY=your_secret_key
JWT_SECRET=jwt_secret_key

# Storage
S3_ENDPOINT=http://localhost:9000
S3_ACCESS_KEY=minio_access
S3_SECRET_KEY=minio_secret
S3_BUCKET=documents
```

### Étape 3: Lancer avec Docker Compose
```bash
docker-compose up -d
```

Services lancés:
- API: http://localhost:8080
- ChromaDB: http://localhost:8000
- PostgreSQL: localhost:5432
- Redis: localhost:6379
- MinIO: http://localhost:9000

### Étape 4: Initialisation Base de Données
```bash
python scripts/init_db.py
python scripts/create_admin.py --email admin@education.sn
```

### Étape 5: Ingestion Documents Initiaux
```bash
python scripts/ingest_documents.py --dir ./data/curriculum
```

## 2. Déploiement Kubernetes (Production)

### Étape 1: Préparer le Cluster
```bash
# Créer le namespace
kubectl create namespace education-rag

# Configurer les secrets
kubectl create secret generic api-secrets \
  --from-literal=openai-key=$OPENAI_API_KEY \
  --from-literal=jwt-secret=$JWT_SECRET \
  -n education-rag
```

### Étape 2: Installer les Charts Helm

#### PostgreSQL
```bash
helm install postgres bitnami/postgresql \
  --namespace education-rag \
  --set auth.postgresPassword=$POSTGRES_PASSWORD \
  --set auth.database=education_rag \
  --set persistence.size=100Gi \
  --set resources.requests.memory=4Gi \
  --set resources.requests.cpu=2
```

#### Redis
```bash
helm install redis bitnami/redis \
  --namespace education-rag \
  --set auth.password=$REDIS_PASSWORD \
  --set master.persistence.size=20Gi \
  --set replica.replicaCount=2
```

#### ChromaDB
```bash
kubectl apply -f k8s/chromadb-deployment.yaml
```

`k8s/chromadb-deployment.yaml`:
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: chromadb
  namespace: education-rag
spec:
  replicas: 3
  selector:
    matchLabels:
      app: chromadb
  template:
    metadata:
      labels:
        app: chromadb
    spec:
      containers:
      - name: chromadb
        image: chromadb/chroma:0.4.22
        ports:
        - containerPort: 8000
        env:
        - name: CHROMA_SERVER_HOST
          value: "0.0.0.0"
        - name: CHROMA_SERVER_PORT
          value: "8000"
        volumeMounts:
        - name: chroma-storage
          mountPath: /chroma/chroma
      volumes:
      - name: chroma-storage
        persistentVolumeClaim:
          claimName: chroma-pvc
---
apiVersion: v1
kind: Service
metadata:
  name: chromadb-service
  namespace: education-rag
spec:
  selector:
    app: chromadb
  ports:
  - port: 8000
    targetPort: 8000
  type: ClusterIP
```

### Étape 3: Déployer l'Application RAG
```bash
kubectl apply -f k8s/rag-application.yaml
```

`k8s/rag-application.yaml`:
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: rag-api
  namespace: education-rag
spec:
  replicas: 3
  selector:
    matchLabels:
      app: rag-api
  template:
    metadata:
      labels:
        app: rag-api
    spec:
      containers:
      - name: rag-api
        image: education-sn/rag-api:latest
        ports:
        - containerPort: 8080
        env:
        - name: APP_ENV
          value: "production"
        - name: OPENAI_API_KEY
          valueFrom:
            secretKeyRef:
              name: api-secrets
              key: openai-key
        resources:
          requests:
            memory: "2Gi"
            cpu: "1"
          limits:
            memory: "4Gi"
            cpu: "2"
        livenessProbe:
          httpGet:
            path: /health
            port: 8080
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /ready
            port: 8080
          initialDelaySeconds: 5
          periodSeconds: 5
```

### Étape 4: Configurer Ingress
```bash
kubectl apply -f k8s/ingress.yaml
```

`k8s/ingress.yaml`:
```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: rag-ingress
  namespace: education-rag
  annotations:
    cert-manager.io/cluster-issuer: letsencrypt-prod
    nginx.ingress.kubernetes.io/rate-limit: "100"
spec:
  tls:
  - hosts:
    - api.education-sn.gov
    secretName: rag-tls
  rules:
  - host: api.education-sn.gov
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: rag-api-service
            port:
              number: 8080
```

### Étape 5: Auto-scaling Configuration
```bash
kubectl apply -f k8s/hpa.yaml
```

`k8s/hpa.yaml`:
```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: rag-api-hpa
  namespace: education-rag
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: rag-api
  minReplicas: 3
  maxReplicas: 20
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
  - type: Resource
    resource:
      name: memory
      target:
        type: Utilization
        averageUtilization: 80
```

## 3. Configuration CI/CD

### GitHub Actions Workflow
`.github/workflows/deploy.yml`:
```yaml
name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v3
    - name: Run Tests
      run: |
        python -m pytest tests/
        npm test

  build:
    needs: test
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v3
    - name: Build Docker Image
      run: |
        docker build -t education-sn/rag-api:${{ github.sha }} .
        docker tag education-sn/rag-api:${{ github.sha }} education-sn/rag-api:latest
    
    - name: Push to Registry
      run: |
        echo ${{ secrets.DOCKER_PASSWORD }} | docker login -u ${{ secrets.DOCKER_USERNAME }} --password-stdin
        docker push education-sn/rag-api:${{ github.sha }}
        docker push education-sn/rag-api:latest

  deploy:
    needs: build
    runs-on: ubuntu-latest
    steps:
    - name: Deploy to Kubernetes
      run: |
        kubectl set image deployment/rag-api rag-api=education-sn/rag-api:${{ github.sha }} -n education-rag
        kubectl rollout status deployment/rag-api -n education-rag
```

## 4. Monitoring et Logging

### Prometheus Configuration
```bash
helm install prometheus prometheus-community/kube-prometheus-stack \
  --namespace monitoring \
  --set grafana.adminPassword=$GRAFANA_PASSWORD
```

### Métriques Personnalisées
```python
# metrics.py
from prometheus_client import Counter, Histogram, Gauge

query_counter = Counter('rag_queries_total', 'Total RAG queries')
query_duration = Histogram('rag_query_duration_seconds', 'Query duration')
active_users = Gauge('rag_active_users', 'Active users')
```

### ELK Stack pour Logs
```bash
helm install elasticsearch elastic/elasticsearch \
  --namespace logging \
  --set replicas=3

helm install kibana elastic/kibana \
  --namespace logging

helm install filebeat elastic/filebeat \
  --namespace logging
```

## 5. Backup et Restore

### Backup Automatique
```bash
# Créer CronJob pour backup
kubectl apply -f k8s/backup-cronjob.yaml
```

`k8s/backup-cronjob.yaml`:
```yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: database-backup
  namespace: education-rag
spec:
  schedule: "0 2 * * *"  # 2h du matin chaque jour
  jobTemplate:
    spec:
      template:
        spec:
          containers:
          - name: backup
            image: postgres:15
            command:
            - /bin/bash
            - -c
            - |
              pg_dump -h postgres-service \
                -U $POSTGRES_USER \
                -d education_rag \
                | gzip > /backup/db-$(date +%Y%m%d).sql.gz
              
              # Upload to S3
              aws s3 cp /backup/db-$(date +%Y%m%d).sql.gz \
                s3://backups/postgres/
          restartPolicy: OnFailure
```

### Restore Procedure
```bash
# Télécharger backup
aws s3 cp s3://backups/postgres/db-20240110.sql.gz .

# Restaurer
gunzip -c db-20240110.sql.gz | \
  psql -h postgres-service -U admin -d education_rag
```

## 6. Security Hardening

### Network Policies
```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: rag-api-netpol
  namespace: education-rag
spec:
  podSelector:
    matchLabels:
      app: rag-api
  policyTypes:
  - Ingress
  - Egress
  ingress:
  - from:
    - namespaceSelector:
        matchLabels:
          name: education-rag
    ports:
    - protocol: TCP
      port: 8080
```

### Secrets Management
```bash
# Utiliser Sealed Secrets
kubectl apply -f https://github.com/bitnami-labs/sealed-secrets/releases/download/v0.24.0/controller.yaml

# Créer secret scellé
echo -n 'my-secret' | kubectl create secret generic my-secret \
  --dry-run=client \
  --from-file=secret=/dev/stdin \
  -o yaml | kubeseal -o yaml > sealed-secret.yaml
```

## 7. Performance Tuning

### Database Optimization
```sql
-- Indexes
CREATE INDEX idx_queries_user_timestamp ON queries(user_id, created_at);
CREATE INDEX idx_documents_subject_level ON documents(subject, level);

-- Partitioning
CREATE TABLE queries_2024 PARTITION OF queries
FOR VALUES FROM ('2024-01-01') TO ('2025-01-01');
```

### Redis Configuration
```conf
# redis.conf
maxmemory 8gb
maxmemory-policy allkeys-lru
save 900 1
save 300 10
save 60 10000
```

### ChromaDB Optimization
```python
# Batch processing
collection.add(
    embeddings=embeddings,
    documents=documents,
    ids=ids,
    batch_size=100  # Process in batches
)
```

## 8. Disaster Recovery

### RPO/RTO Targets
- **RPO**: 1 heure maximum
- **RTO**: 4 heures maximum

### Failover Procedure
```bash
# 1. Vérifier état du cluster principal
kubectl get nodes -o wide

# 2. Basculer vers cluster secondaire
kubectl config use-context disaster-recovery-cluster

# 3. Mettre à jour DNS
./scripts/update-dns.sh api.education-sn.gov $DR_CLUSTER_IP

# 4. Vérifier services
kubectl get pods -n education-rag
kubectl logs -n education-rag deployment/rag-api
```

## 9. Troubleshooting

### Problèmes Courants

#### High Memory Usage
```bash
# Identifier pods consommateurs
kubectl top pods -n education-rag --sort-by=memory

# Redémarrer si nécessaire
kubectl rollout restart deployment/rag-api -n education-rag
```

#### Slow Queries
```bash
# Analyser logs
kubectl logs -n education-rag deployment/rag-api | grep "slow_query"

# Vérifier indexes ChromaDB
kubectl exec -it chromadb-pod -- chroma index-stats
```

#### Connection Issues
```bash
# Tester connectivité
kubectl run debug --image=busybox -it --rm --restart=Never -- sh
wget -O- http://chromadb-service:8000/api/v1/heartbeat
```

## 10. Scripts Utilitaires

### Health Check Script
```bash
#!/bin/bash
# health-check.sh

services=("rag-api" "chromadb" "postgres" "redis")

for service in "${services[@]}"; do
  status=$(kubectl get pods -n education-rag -l app=$service -o jsonpath='{.items[0].status.phase}')
  if [ "$status" != "Running" ]; then
    echo "Alert: $service is not running (Status: $status)"
    # Send alert
  fi
done
```

### Performance Test
```bash
# load-test.sh
#!/bin/bash

ab -n 1000 -c 10 \
  -H "Authorization: Bearer $TOKEN" \
  -p query.json \
  -T application/json \
  https://api.education-sn.gov/rag/query
```

## Support et Contact

- **Email Technique**: devops@education-sn.gov
- **Slack**: #rag-deployment
- **On-Call**: +221 XX XXX XX XX
- **Documentation**: https://docs.education-sn.gov/deployment
- **Monitoring Dashboard**: https://grafana.education-sn.gov