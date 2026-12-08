import {
  booksDatasetSchema, sourcesDatasetSchema, psychologyDatasetSchema,
  businessReferencesDatasetSchema, mappingsDatasetSchema, aliasesDatasetSchema,
  localExamplesDatasetSchema, decisionRulesDatasetSchema, manifestSchema,
} from '@jual-lah/shared/knowledge';
import { loadStaticJson } from '@/services/json.service';
import { promptTemplateSchema } from '@jual-lah/shared/ai';

const dataPath = (name: string) => `/data/${name}.json`;
const load = <T>(name: string, schema: import('zod').ZodType<T>) => loadStaticJson(dataPath(name), schema);

export const knowledgeService = {
  async getBooks() { return (await load('books', booksDatasetSchema)).records; },
  async getSources() { return (await load('sources', sourcesDatasetSchema)).records; },
  async getPsychologyPrinciples() { return (await load('psychology', psychologyDatasetSchema)).records; },
  async getPsychologyById(id: string) { return (await this.getPsychologyPrinciples()).find((item) => item.id === id) ?? null; },
  async getBusinessReferences() { return (await load('business-references', businessReferencesDatasetSchema)).records; },
  async getReferencesByPromotion(promotionId: string) { return (await this.getBusinessReferences()).filter((item) => item.promotionId === promotionId); },
  async getPromotionPsychologyMappings() { return (await load('promotion-psychology-mappings', mappingsDatasetSchema)).records; },
  async getPsychologyAliases() { return (await load('psychology-aliases', aliasesDatasetSchema)).records; },
  async getLocalExamples() { return (await load('local-examples', localExamplesDatasetSchema)).records; },
  async getCandidateRules() { return (await load('decision-rules', decisionRulesDatasetSchema)).records; },
  async getKnowledgeManifest() { return load('knowledge-manifest', manifestSchema); },
  async getPromptTemplate() { return load('prompt-templates', promptTemplateSchema); },
};
