# API REST Documentation - Système RAG Éducatif

## Base URL
```
Production: https://api.education-sn.gov
Staging: https://staging-api.education-sn.gov
Development: http://localhost:8080
```

## Authentication
Toutes les requêtes nécessitent un JWT token dans le header:
```
Authorization: Bearer <token>
```

## Endpoints

### 1. Authentication

#### POST /auth/login
**Description**: Connexion utilisateur

**Request Body**:
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response** (200 OK):
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIs...",
  "expires_in": 3600,
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "role": "student",
    "level": 3
  }
}
```

#### POST /auth/refresh
**Description**: Renouvellement du token

**Request Body**:
```json
{
  "refresh_token": "eyJhbGciOiJIUzI1NiIs..."
}
```

### 2. RAG Queries

#### POST /rag/query
**Description**: Soumettre une question au système RAG

**Request Body**:
```json
{
  "query": "Explique-moi le théorème de Pythagore",
  "context": {
    "subject": "mathematics",
    "level": 3,
    "language": "fr"
  },
  "options": {
    "adaptive": true,
    "self_reflective": true,
    "max_tokens": 1000
  }
}
```

**Response** (200 OK):
```json
{
  "id": "query_uuid",
  "response": "Le théorème de Pythagore établit que...",
  "sources": [
    {
      "document_id": "doc_123",
      "title": "Mathématiques 3ème",
      "page": 45,
      "relevance_score": 0.92
    }
  ],
  "metadata": {
    "difficulty_level": 3,
    "confidence_score": 0.87,
    "processing_time_ms": 1250,
    "tokens_used": 450
  }
}
```

#### GET /rag/history
**Description**: Historique des requêtes utilisateur

**Query Parameters**:
- `limit` (integer): Nombre de résultats (défaut: 20)
- `offset` (integer): Pagination (défaut: 0)
- `subject` (string): Filtrer par matière
- `from_date` (ISO 8601): Date de début
- `to_date` (ISO 8601): Date de fin

**Response** (200 OK):
```json
{
  "total": 150,
  "items": [
    {
      "id": "query_uuid",
      "query": "Explique-moi le théorème de Pythagore",
      "timestamp": "2024-01-10T14:30:00Z",
      "subject": "mathematics",
      "level": 3
    }
  ],
  "pagination": {
    "limit": 20,
    "offset": 0,
    "has_more": true
  }
}
```

### 3. Document Management

#### POST /documents/upload
**Description**: Télécharger un document PDF pour l'indexation

**Request**: Multipart/form-data
- `file`: Fichier PDF
- `metadata`: JSON metadata

**Metadata Structure**:
```json
{
  "title": "Manuel de Mathématiques 3ème",
  "subject": "mathematics",
  "level": 3,
  "year": 2024,
  "language": "fr",
  "tags": ["géométrie", "algèbre"]
}
```

**Response** (201 Created):
```json
{
  "document_id": "doc_uuid",
  "status": "processing",
  "estimated_time_seconds": 180,
  "chunks_count": 0
}
```

#### GET /documents/{document_id}/status
**Description**: Vérifier le statut de traitement d'un document

**Response** (200 OK):
```json
{
  "document_id": "doc_uuid",
  "status": "completed",
  "chunks_count": 125,
  "embeddings_count": 125,
  "processing_time_seconds": 165,
  "accuracy_score": 0.98
}
```

#### GET /documents
**Description**: Lister les documents disponibles

**Query Parameters**:
- `subject` (string): Filtrer par matière
- `level` (integer): Filtrer par niveau
- `search` (string): Recherche textuelle

**Response** (200 OK):
```json
{
  "total": 45,
  "documents": [
    {
      "id": "doc_uuid",
      "title": "Manuel de Mathématiques 3ème",
      "subject": "mathematics",
      "level": 3,
      "chunks_count": 125,
      "created_at": "2024-01-01T10:00:00Z"
    }
  ]
}
```

### 4. Adaptive Learning

#### GET /adaptive/profile
**Description**: Obtenir le profil d'apprentissage adaptatif

**Response** (200 OK):
```json
{
  "user_id": "user_uuid",
  "current_levels": {
    "mathematics": 3,
    "physics": 2,
    "french": 4
  },
  "performance_metrics": {
    "overall_score": 0.75,
    "improvement_rate": 0.12,
    "engagement_score": 0.88
  },
  "recommendations": [
    {
      "subject": "mathematics",
      "suggested_level": 4,
      "confidence": 0.82
    }
  ]
}
```

#### POST /adaptive/adjust
**Description**: Ajuster manuellement le niveau de difficulté

**Request Body**:
```json
{
  "subject": "mathematics",
  "new_level": 4,
  "reason": "manual_adjustment"
}
```

### 5. Analytics

#### GET /analytics/performance
**Description**: Métriques de performance utilisateur

**Query Parameters**:
- `period` (string): day|week|month|year
- `subject` (string): Matière spécifique

**Response** (200 OK):
```json
{
  "period": "week",
  "metrics": {
    "queries_count": 45,
    "average_confidence": 0.83,
    "subjects_covered": ["mathematics", "physics"],
    "time_spent_minutes": 320,
    "correct_answers_rate": 0.78
  },
  "progress": {
    "levels_completed": 2,
    "achievements_unlocked": ["fast_learner", "consistent_user"],
    "next_milestone": "complete_chapter_5"
  }
}
```

#### GET /analytics/insights
**Description**: Insights d'apprentissage personnalisés

**Response** (200 OK):
```json
{
  "insights": [
    {
      "type": "strength",
      "subject": "mathematics",
      "description": "Excellente compréhension de la géométrie",
      "confidence": 0.91
    },
    {
      "type": "improvement_area",
      "subject": "physics",
      "description": "Réviser les lois de Newton",
      "confidence": 0.76
    }
  ],
  "learning_patterns": {
    "best_time": "14:00-16:00",
    "preferred_content_type": "visual",
    "attention_span_minutes": 25
  }
}
```

### 6. Feedback

#### POST /feedback/submit
**Description**: Soumettre un feedback sur une réponse

**Request Body**:
```json
{
  "query_id": "query_uuid",
  "rating": 4,
  "helpful": true,
  "comments": "Explication claire mais pourrait avoir plus d'exemples",
  "error_report": null
}
```

**Response** (201 Created):
```json
{
  "feedback_id": "feedback_uuid",
  "status": "received",
  "will_improve": true
}
```

## Error Responses

### Standard Error Format
```json
{
  "error": {
    "code": "RESOURCE_NOT_FOUND",
    "message": "Document not found",
    "details": {
      "document_id": "doc_123",
      "suggestion": "Check if the document exists"
    },
    "timestamp": "2024-01-10T14:30:00Z",
    "request_id": "req_uuid"
  }
}
```

### Error Codes
| Code | HTTP Status | Description |
|------|------------|-------------|
| UNAUTHORIZED | 401 | Token invalide ou expiré |
| FORBIDDEN | 403 | Permissions insuffisantes |
| RESOURCE_NOT_FOUND | 404 | Ressource non trouvée |
| VALIDATION_ERROR | 400 | Données invalides |
| RATE_LIMIT_EXCEEDED | 429 | Limite de taux dépassée |
| INTERNAL_ERROR | 500 | Erreur serveur |
| SERVICE_UNAVAILABLE | 503 | Service temporairement indisponible |

## Rate Limiting

Limites par défaut:
- **Free tier**: 100 requêtes/heure
- **Student**: 500 requêtes/heure
- **Teacher**: 1000 requêtes/heure
- **Admin**: Illimité

Headers de réponse:
```
X-RateLimit-Limit: 500
X-RateLimit-Remaining: 123
X-RateLimit-Reset: 1641826800
```

## Webhooks

### Configuration
POST /webhooks/configure
```json
{
  "url": "https://your-server.com/webhook",
  "events": ["document.processed", "query.completed"],
  "secret": "webhook_secret_key"
}
```

### Events
- `document.processed`: Document entièrement indexé
- `query.completed`: Requête RAG terminée
- `level.adjusted`: Niveau adaptatif modifié
- `achievement.unlocked`: Nouveau achievement

### Payload Example
```json
{
  "event": "document.processed",
  "timestamp": "2024-01-10T14:30:00Z",
  "data": {
    "document_id": "doc_uuid",
    "chunks_count": 125,
    "processing_time": 165
  },
  "signature": "sha256_signature"
}
```

## SDKs et Exemples

### Python
```python
from education_rag import Client

client = Client(api_key="your_api_key")
response = client.rag.query(
    "Explique-moi le théorème de Pythagore",
    subject="mathematics",
    level=3
)
print(response.text)
```

### JavaScript
```javascript
const { EducationRAG } = require('@education-sn/rag-sdk');

const client = new EducationRAG({ apiKey: 'your_api_key' });
const response = await client.query({
  query: 'Explique-moi le théorème de Pythagore',
  context: { subject: 'mathematics', level: 3 }
});
console.log(response.text);
```

### cURL
```bash
curl -X POST https://api.education-sn.gov/rag/query \
  -H "Authorization: Bearer your_token" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "Explique-moi le théorème de Pythagore",
    "context": {
      "subject": "mathematics",
      "level": 3
    }
  }'
```

## Versioning

L'API utilise le versioning dans l'URL:
- Current: `/v1/`
- Beta: `/v2-beta/`
- Deprecated: `/v0/` (jusqu'au 2024-06-01)

## Support

- Email: api-support@education-sn.gov
- Documentation: https://docs.education-sn.gov
- Status: https://status.education-sn.gov
- Discord: https://discord.gg/education-sn