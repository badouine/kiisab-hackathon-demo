# Documentation - Système RAG Éducatif Sénégalais

## Index de la Documentation

### 🏗️ Architecture
- **[Architecture Technique](architecture.md)** - Vue d'ensemble complète du système
- **[Diagrammes](../diagrams/)** - Visualisations architecturales

### 🔌 API
- **[Documentation API REST](api-documentation.md)** - Endpoints, exemples et SDKs

### 🚀 Déploiement
- **[Guide de Déploiement](deployment-guide.md)** - Instructions complètes pour tous les environnements

### 📊 Diagrammes Disponibles

#### Architecture Système
```mermaid
graph TB
    UI[Interface Web] --> Gateway[API Gateway]
    Gateway --> RAG[Service RAG]
    RAG --> ChromaDB[(Vector Store)]
    RAG --> OpenAI[OpenAI API]
```

Voir le [diagramme complet](../diagrams/architecture.mermaid)

#### Pipeline RAG
Processus de bout en bout depuis l'ingestion des documents jusqu'à la génération des réponses.

Voir le [diagramme du pipeline](../diagrams/rag-pipeline.mermaid)

#### Composants
Architecture détaillée des classes et interfaces du système.

Voir le [diagramme des composants](../diagrams/component-diagram.mermaid)

## Configuration Exemple

Le système utilise une configuration YAML pour définir les paramètres RAG:

```yaml
rag:
  vector_store: chromadb
  embedding_model: text-embedding-3-small
  chunk_size: 1000
  chunk_overlap: 200
  collection_name: curriculum

adaptive_rag:
  difficulty_levels: 5
  adjustment_threshold: 0.7

self_reflective:
  error_analysis: true
  pattern_detection: true
  feedback_loops: 3
```

Voir l'[exemple complet](../examples/rag-config.example.yaml)

## Liens Rapides

| Section | Description | Lien |
|---------|-------------|------|
| Installation | Guide d'installation locale | [deployment-guide.md#1-déploiement-local-development](deployment-guide.md#1-déploiement-local-development) |
| API Reference | Documentation complète de l'API | [api-documentation.md](api-documentation.md) |
| Architecture | Détails techniques de l'architecture | [architecture.md](architecture.md) |
| Monitoring | Configuration du monitoring | [deployment-guide.md#4-monitoring-et-logging](deployment-guide.md#4-monitoring-et-logging) |
| Security | Mesures de sécurité | [deployment-guide.md#6-security-hardening](deployment-guide.md#6-security-hardening) |

## Support

Pour toute question sur cette documentation:

- **Email**: docs@education-sn.gov
- **Issues**: https://github.com/education-sn/rag-system/issues
- **Wiki**: https://github.com/education-sn/rag-system/wiki

---

*Dernière mise à jour: Janvier 2024*