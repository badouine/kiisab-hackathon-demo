import { Injectable, Logger } from '@nestjs/common';

export interface LessonStructure {
  titre: string;
  definition?: string;
  theorie?: string;           // Support THÉORIE: 
  chapitre?: string;          // Support CHAPITRE:
  motsCles?: string[];        // Support MotsCles:
  competence?: string;        // Support Compétence:
  exercices: ExerciceStructure[];
  metadata: {
    niveau: string;
    matiere: string;
    chapitre?: string;
    page?: number;
  };
}

export interface ExerciceStructure {
  numero: number;
  enonce: string;
  type: 'qcm' | 'calcul' | 'raisonnement' | 'application' | string; // Support TYPE: personnalisé
  difficulte: 1 | 2 | 3 | 4 | 5;
  correction?: string;
  reponseCorrecte?: string;     // Réponse extraite avec marqueur *RéponseCorrecte*
  explication?: string;         // Explication pédagogique
  criteres?: string;           // Critères d'évaluation
  contexte?: string;           // Support Contexte:
  difficulteExplicite?: string; // Support Difficulté: (string)
  competenceExercice?: string; // Support Compétence: spécifique à l'exercice
  motsClesExercice?: string[]; // Support MotsCles: pour l'exercice
  sourceType: 'curriculum' | 'generated'; // Source de la réponse
}

@Injectable()
export class StructuredCurriculumProcessor {
  private readonly logger = new Logger(StructuredCurriculumProcessor.name);

  /**
   * Parse le contenu PDF selon ta structure : Titre + Définition + Exercices
   */
  async parseStructuredCurriculum(
    text: string, 
    metadata: { niveau: string; matiere: string }
  ): Promise<LessonStructure[]> {
    const lessons: LessonStructure[] = [];

    // 1. Diviser par leçons (recherche patterns titres)
    const lessonSections = this.extractLessonSections(text);

    for (const [index, section] of lessonSections.entries()) {
      try {
        // 2. Extraire titre de la leçon
        const titre = this.extractLessonTitle(section);
        
        // 3. Extraire définition si présente
        const definition = this.extractDefinition(section);
        
        // 4. NOUVEAUX EXTRACTIONS - Support marqueurs étendus
        const theorie = this.extractTheorie(section);
        const chapitre = this.extractChapitre(section);
        const motsCles = this.extractMotsCles(section);
        const competence = this.extractCompetence(section);
        
        // 5. Extraire exercices structurés
        const exercices = this.extractExercices(section);

        // 6. Valider que la leçon a du contenu utile
        if (titre && (definition || theorie || exercices.length > 0)) {
          lessons.push({
            titre,
            definition,
            theorie,
            chapitre,
            motsCles,
            competence,
            exercices,
            metadata: {
              ...metadata,
              chapitre: chapitre || `Leçon ${index + 1}`,
            }
          });

          this.logger.log(`✅ Leçon extraite: "${titre}" - ${exercices.length} exercice(s)`);
        }

      } catch (error) {
        this.logger.warn(`⚠️ Erreur parsing leçon ${index + 1}: ${error.message}`);
      }
    }

    this.logger.log(`📚 Total leçons extraites: ${lessons.length} pour ${metadata.niveau} ${metadata.matiere}`);
    return lessons;
  }

  /**
   * Divise le texte en sections de leçons
   */
  private extractLessonSections(text: string): string[] {
    // Patterns pour identifier les titres de leçons
    const titlePatterns = [
      /^[A-Z][A-Z\s\d\.:-]{10,}$/gm, // TITRES EN MAJUSCULES
      /^Leçon\s+\d+[:\s]*.+$/gim,   // Leçon 1: Titre
      /^Chapitre\s+\d+[:\s]*.+$/gim, // Chapitre 1: Titre
      /^\d+[\.)]\s*[A-Z][^.]*$/gm,   // 1. Titre ou 1) Titre
      /^[IVX]+[\.)]\s*[A-Z][^.]*$/gm, // I. Titre ou IV) Titre
    ];

    // Trouver toutes les positions des titres
    const titlePositions: { position: number; title: string }[] = [];
    
    for (const pattern of titlePatterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        titlePositions.push({
          position: match.index,
          title: match[0].trim()
        });
      }
    }

    // Trier par position et diviser le texte
    titlePositions.sort((a, b) => a.position - b.position);
    
    const sections: string[] = [];
    for (let i = 0; i < titlePositions.length; i++) {
      const start = titlePositions[i].position;
      const end = titlePositions[i + 1]?.position || text.length;
      
      const sectionText = text.slice(start, end).trim();
      if (sectionText.length > 50) { // Ignorer sections trop courtes
        sections.push(sectionText);
      }
    }

    // Si aucune section trouvée, traiter tout le texte comme une leçon
    if (sections.length === 0) {
      sections.push(text);
    }

    return sections;
  }

  /**
   * Extrait le titre d'une section
   */
  private extractLessonTitle(sectionText: string): string {
    const lines = sectionText.split('\n').map(l => l.trim()).filter(l => l);
    
    if (lines.length === 0) return 'Leçon sans titre';
    
    // Le premier ligne non-vide est généralement le titre
    let title = lines[0];
    
    // Nettoyer le titre
    title = title.replace(/^(Leçon|Chapitre)\s*\d*[:\.\)\s]*/i, '');
    title = title.replace(/^[IVX\d]+[\.\)\s]*/i, '');
    title = title.trim();
    
    return title || 'Leçon sans titre';
  }

  /**
   * Extrait la définition d'une section
   */
  private extractDefinition(sectionText: string): string | undefined {
    // Patterns pour identifier les définitions
    const definitionPatterns = [
      /(?:Définition|Def\.?)[:\s]+([\s\S]*?)(?=\n\s*[A-Z]|\n\s*\d+|\n\s*Exercice|\n\s*Exemple|$)/i,
      /(?:On appelle|On dit que|Soit)[^.]*\./i,
      /(?:Un|Une|Le|La)\s+[^.]*(?:est|sont)[^.]*\./i,
    ];

    for (const pattern of definitionPatterns) {
      const match = sectionText.match(pattern);
      if (match) {
        let definition = match[1] || match[0];
        definition = definition.trim();
        
        // Valider que c'est une vraie définition (pas trop courte/longue)
        if (definition.length >= 20 && definition.length <= 500) {
          return definition;
        }
      }
    }

    return undefined;
  }

  /**
   * Extrait les exercices d'une section
   */
  private extractExercices(sectionText: string): ExerciceStructure[] {
    const exercices: ExerciceStructure[] = [];

    // Patterns pour identifier les exercices
    const exercicePattern = /(?:Exercice|Problème|Question)\s*(\d+)[:\s]*([\s\S]*?)(?=(?:Exercice|Problème|Question)\s*\d+|$)/gi;
    
    let match;
    let exerciceNumber = 1;
    
    while ((match = exercicePattern.exec(sectionText)) !== null) {
      const numeroStr = match[1];
      const contenu = match[2].trim();
      
      if (contenu.length >= 20) { // Ignorer exercices trop courts
        const exercice: ExerciceStructure = {
          numero: parseInt(numeroStr) || exerciceNumber,
          enonce: contenu,
          type: this.detectExerciceType(contenu),
          difficulte: this.estimateDifficulty(contenu),
          sourceType: 'generated', // Par défaut, sera écrasé si réponse curriculum trouvée
        };

        // Extraire réponse correcte et métadonnées selon vos marqueurs ÉTENDUS
        const responseData = this.extractDetailedResponse(contenu);
        if (responseData.reponseCorrecte) {
          exercice.reponseCorrecte = responseData.reponseCorrecte;
          exercice.sourceType = 'curriculum';
        } else {
          exercice.sourceType = 'generated';
        }
        
        // Assignation des marqueurs classiques
        if (responseData.explication) exercice.explication = responseData.explication;
        if (responseData.criteres) exercice.criteres = responseData.criteres;
        if (responseData.correction) exercice.correction = responseData.correction;
        
        // Assignation des NOUVEAUX marqueurs étendus
        if (responseData.contexte) exercice.contexte = responseData.contexte;
        if (responseData.difficulteExplicite) exercice.difficulteExplicite = responseData.difficulteExplicite;
        if (responseData.competenceExercice) exercice.competenceExercice = responseData.competenceExercice;
        if (responseData.motsClesExercice) exercice.motsClesExercice = responseData.motsClesExercice;
        if (responseData.typeExercice) exercice.type = responseData.typeExercice;

        exercices.push(exercice);
        exerciceNumber++;
      }
    }

    // Si aucun exercice formaté trouvé, chercher des questions/calculs simples
    if (exercices.length === 0) {
      const simpleQuestions = this.extractSimpleQuestions(sectionText);
      exercices.push(...simpleQuestions);
    }

    return exercices;
  }

  /**
   * Détecte le type d'exercice
   */
  private detectExerciceType(contenu: string): 'qcm' | 'calcul' | 'raisonnement' | 'application' {
    const contenuLower = contenu.toLowerCase();

    // QCM
    if (contenu.includes('a)') || contenu.includes('b)') || contenu.includes('c)')) {
      return 'qcm';
    }

    // Calcul
    if (contenuLower.includes('calcul') || /[\d\+\-\*\/\=\(\)]/g.test(contenu)) {
      return 'calcul';
    }

    // Application
    if (contenuLower.includes('appliqu') || contenuLower.includes('utilise') || contenuLower.includes('exemple')) {
      return 'application';
    }

    // Par défaut, raisonnement
    return 'raisonnement';
  }

  /**
   * Estime la difficulté d'un exercice
   */
  private estimateDifficulty(contenu: string): 1 | 2 | 3 | 4 | 5 {
    const complexity = contenu.length + 
                      (contenu.split('?').length - 1) * 10 + // Nombre de questions
                      (contenu.match(/[\d\+\-\*\/\(\)]/g) || []).length; // Complexité mathématique

    if (complexity < 50) return 1;      // Très facile
    if (complexity < 100) return 2;     // Facile  
    if (complexity < 200) return 3;     // Moyen
    if (complexity < 400) return 4;     // Difficile
    return 5;                           // Très difficile
  }


  /**
   * Extrait la correction si présente (MÉTHODE LEGACY - gardée pour compatibilité)
   */
  private extractCorrection(contenu: string): string | undefined {
    const correctionPatterns = [
      /(?:Correction|Solution|Réponse)[:\s]+([\s\S]*?)$/i,
      /(?:Rép\.?|Sol\.?)[:\s]+([\s\S]*?)$/i,
    ];

    for (const pattern of correctionPatterns) {
      const match = contenu.match(pattern);
      if (match && match[1].trim().length > 5) {
        return match[1].trim();
      }
    }

    return undefined;
  }

  /**
   * Extrait des questions simples si pas de format exercice
   */
  private extractSimpleQuestions(sectionText: string): ExerciceStructure[] {
    const questions: ExerciceStructure[] = [];
    
    // Chercher des phrases avec "?" 
    const questionSentences = sectionText.match(/[^.!?]*\?/g) || [];
    
    questionSentences.forEach((question, index) => {
      const cleanQuestion = question.trim();
      if (cleanQuestion.length >= 20) {
        questions.push({
          numero: index + 1,
          enonce: cleanQuestion,
          type: 'raisonnement',
          difficulte: 2,
          sourceType: 'generated', // Questions simples = générées
        });
      }
    });

    return questions;
  }

  /**
   * ========== NOUVELLES MÉTHODES D'EXTRACTION ==========
   */

  /**
   * Extrait la section THÉORIE:
   */
  private extractTheorie(sectionText: string): string | undefined {
    const theoriePatterns = [
      /(?:THÉORIE|Théorie|THEORY)[:\s]+([\s\S]*?)(?=\n\s*[A-Z]|\n\s*Exercice|\n\s*Définition|$)/i,
      /(?:RAPPEL|Rappel)[:\s]+([\s\S]*?)(?=\n\s*[A-Z]|\n\s*Exercice|$)/i,
    ];

    for (const pattern of theoriePatterns) {
      const match = sectionText.match(pattern);
      if (match) {
        const theorie = match[1].trim();
        if (theorie.length >= 20 && theorie.length <= 1000) {
          return theorie;
        }
      }
    }

    return undefined;
  }

  /**
   * Extrait CHAPITRE:
   */
  private extractChapitre(sectionText: string): string | undefined {
    const chapitrePatterns = [
      /(?:CHAPITRE|Chapitre)[:\s]+([\s\S]*?)(?=\n|$)/i,
      /(?:Chapter|CHAPTER)[:\s]+([\s\S]*?)(?=\n|$)/i,
    ];

    for (const pattern of chapitrePatterns) {
      const match = sectionText.match(pattern);
      if (match) {
        const chapitre = match[1].trim();
        if (chapitre.length >= 5 && chapitre.length <= 200) {
          return chapitre;
        }
      }
    }

    return undefined;
  }

  /**
   * Extrait MotsCles:
   */
  private extractMotsCles(sectionText: string): string[] | undefined {
    const motsClesPatterns = [
      /(?:MotsCles|Mots[- ]?Clés?|Keywords?)[:\s]+([\s\S]*?)(?=\n\s*[A-Z]|$)/i,
      /(?:Vocabulaire|VOCABULAIRE)[:\s]+([\s\S]*?)(?=\n\s*[A-Z]|$)/i,
    ];

    for (const pattern of motsClesPatterns) {
      const match = sectionText.match(pattern);
      if (match) {
        const motsClesText = match[1].trim();
        // Diviser par virgules, points-virgules ou tirets
        const motsCles = motsClesText
          .split(/[,;•\-\n]/)
          .map(mot => mot.trim())
          .filter(mot => mot.length > 2);
        
        if (motsCles.length > 0) {
          return motsCles;
        }
      }
    }

    return undefined;
  }

  /**
   * Extrait Compétence:
   */
  private extractCompetence(sectionText: string): string | undefined {
    const competencePatterns = [
      /(?:Compétence|COMPÉTENCE|Competency)[:\s]+([\s\S]*?)(?=\n\s*[A-Z]|\n\s*Exercice|$)/i,
      /(?:Objectif|OBJECTIF|Objective)[:\s]+([\s\S]*?)(?=\n\s*[A-Z]|\n\s*Exercice|$)/i,
    ];

    for (const pattern of competencePatterns) {
      const match = sectionText.match(pattern);
      if (match) {
        const competence = match[1].trim();
        if (competence.length >= 10 && competence.length <= 300) {
          return competence;
        }
      }
    }

    return undefined;
  }

  /**
   * Extension de extractDetailedResponse pour supporter TOUS les marqueurs
   */
  private extractDetailedResponse(contenu: string): {
    reponseCorrecte?: string;
    explication?: string;
    criteres?: string;
    correction?: string;
    contexte?: string;
    difficulteExplicite?: string;
    competenceExercice?: string;
    motsClesExercice?: string[];
    typeExercice?: string;
  } {
    const result: any = {};

    // 1. PRIORITÉ : Vos marqueurs existants
    const reponsePattern = /\*RéponseCorrecte\*\s*[:\s]*([\s\S]*?)(?=\*|$|\n\s*[A-Z])/i;
    const reponseMatch = contenu.match(reponsePattern);
    if (reponseMatch) {
      result.reponseCorrecte = reponseMatch[1].trim();
    }

    const explanationPattern = /\*Explication\*\s*[:\s]*([\s\S]*?)(?=\*|$|\n\s*[A-Z])/i;
    const explanationMatch = contenu.match(explanationPattern);
    if (explanationMatch) {
      result.explication = explanationMatch[1].trim();
    }

    const criteresPattern = /\*Critères?\*\s*[:\s]*([\s\S]*?)(?=\*|$|\n\s*[A-Z])/i;
    const criteresMatch = contenu.match(criteresPattern);
    if (criteresMatch) {
      result.criteres = criteresMatch[1].trim();
    }

    // 2. NOUVEAUX MARQUEURS ÉTENDUS
    const contextePattern = /(?:Contexte|CONTEXTE)[:\s]+([\s\S]*?)(?=\n\s*[A-Z]|\n|$)/i;
    const contexteMatch = contenu.match(contextePattern);
    if (contexteMatch) {
      result.contexte = contexteMatch[1].trim();
    }

    const difficultePattern = /(?:Difficulté|DIFFICULTÉ|Difficulty)[:\s]+([\s\S]*?)(?=\n\s*[A-Z]|\n|$)/i;
    const difficulteMatch = contenu.match(difficultePattern);
    if (difficulteMatch) {
      result.difficulteExplicite = difficulteMatch[1].trim();
    }

    const competencePattern = /(?:Compétence|COMPÉTENCE)[:\s]+([\s\S]*?)(?=\n\s*[A-Z]|\n|$)/i;
    const competenceMatch = contenu.match(competencePattern);
    if (competenceMatch) {
      result.competenceExercice = competenceMatch[1].trim();
    }

    const typePattern = /(?:TYPE|Type)[:\s]+([\s\S]*?)(?=\n\s*[A-Z]|\n|$)/i;
    const typeMatch = contenu.match(typePattern);
    if (typeMatch) {
      result.typeExercice = typeMatch[1].trim();
    }

    const motsClesPattern = /(?:MotsCles|Mots[- ]?Clés?)[:\s]+([\s\S]*?)(?=\n\s*[A-Z]|\n|$)/i;
    const motsClesMatch = contenu.match(motsClesPattern);
    if (motsClesMatch) {
      const motsClesText = motsClesMatch[1].trim();
      result.motsClesExercice = motsClesText
        .split(/[,;•\-]/)
        .map(mot => mot.trim())
        .filter(mot => mot.length > 2);
    }

    // 3. FALLBACK : Patterns classiques si pas de marqueurs
    if (!result.reponseCorrecte) {
      const classicPatterns = [
        /(?:Réponse|Solution|Résultat)[:\s]+([\s\S]*?)(?=\n|$)/i,
        /(?:Les diviseurs de \d+ sont|On obtient)[:\s]*([\s\S]*?)(?=\n|$)/i,
        /(?:Rép\.?|Sol\.?)[:\s]+([\s\S]*?)$/i,
      ];

      for (const pattern of classicPatterns) {
        const match = contenu.match(pattern);
        if (match && match[1].trim().length > 3) {
          result.correction = match[1].trim();
          break;
        }
      }
    }

    return result;
  }
}