import { rmStringToSen } from '@/components/forms/fields';
import { localProductsRepository } from '../repositories/local-products.repository';
import type { Product, ProductListResult, ProductSummary, ProductQueryParams, ProductFormValues, ProductStatus } from '../types/product.types';

function formToPayload(values: Partial<ProductFormValues>) {
  return {
    ...(values.name !== undefined ? { name: values.name.trim() } : {}),
    ...(values.category !== undefined ? { category: values.category } : {}),
    ...(values.costPrice !== undefined ? { costPriceSen: rmStringToSen(values.costPrice) } : {}),
    ...(values.sellingPrice !== undefined ? { sellingPriceSen: rmStringToSen(values.sellingPrice) } : {}),
    ...(values.unit !== undefined ? { unit: values.unit } : {}),
    ...(values.description !== undefined ? { description: values.description.trim() || null } : {}),
    ...(values.stockQuantity !== undefined ? { stockQuantity: values.stockQuantity.trim() === '' ? null : Number(values.stockQuantity) } : {}),
  };
}

/** Promise-shaped local service keeps existing component interaction flow. */
export const productsService = {
  async getProducts(params: ProductQueryParams): Promise<ProductListResult> { return localProductsRepository.listProducts(params); },
  async getProductById(id: string): Promise<Product> { return localProductsRepository.getProductById(id); },
  async createProduct(values: ProductFormValues): Promise<Product> {
    return localProductsRepository.createProduct(formToPayload(values) as Parameters<typeof localProductsRepository.createProduct>[0]);
  },
  async updateProduct(id: string, values: Partial<ProductFormValues> & { status?: ProductStatus }): Promise<Product> {
    return localProductsRepository.updateProduct(id, { ...formToPayload(values), ...(values.status ? { status: values.status } : {}) });
  },
  async deleteProduct(id: string): Promise<{ deleted: boolean }> { localProductsRepository.deleteProduct(id); return { deleted: true }; },
  async archiveProduct(id: string): Promise<Product> { return localProductsRepository.archiveProduct(id); },
  async restoreProduct(id: string): Promise<Product> { return localProductsRepository.restoreProduct(id); },
  async getProductSummary(): Promise<ProductSummary> { return localProductsRepository.getProductSummary(); },
  async getActiveProducts(): Promise<Product[]> { return localProductsRepository.getActiveProducts(); },
};
