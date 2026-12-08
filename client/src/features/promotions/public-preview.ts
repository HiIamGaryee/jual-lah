import type { PublicPromotionPreview } from '@jual-lah/shared';

/**
 * Public projection of the canonical promotion dataset (first 8 concepts).
 * Generated from server/src/knowledge/promotions.json — subset of public fields only,
 * so unauthenticated landing visitors never call protected endpoints.
 */
export const PUBLIC_PROMOTION_PREVIEWS: readonly PublicPromotionPreview[] = [
  {
    "id": "P01",
    "slug": "combo-jimat",
    "name": {
      "ms": "Combo Jimat",
      "en": "Bundle Deal",
      "zh": "组合套餐"
    },
    "description": {
      "ms": "Gabungkan beberapa produk dalam satu pakej harga istimewa.",
      "en": "Combine several products into one special-price package.",
      "zh": "将多个商品组合成一个特价套餐。"
    },
    "example": {
      "ms": "Nasi Lemak + Teh Ais = RM6.50",
      "en": "Nasi Lemak + Iced Tea = RM6.50",
      "zh": "椰浆饭 + 冰茶 = RM6.50"
    },
    "categoryIds": [
      "bundle"
    ],
    "surface": "orange"
  },
  {
    "id": "P02",
    "slug": "beli-satu-percuma-satu",
    "name": {
      "ms": "Beli 1 Percuma 1",
      "en": "Buy One Get One",
      "zh": "买一送一"
    },
    "description": {
      "ms": "Beli satu unit, dapat satu unit percuma.",
      "en": "Buy one unit, get one free.",
      "zh": "买一件，送一件。"
    },
    "example": {
      "ms": "Beli 1 kuih, free 1",
      "en": "Buy 1 kuih, get 1 free",
      "zh": "买一个糕点送一个"
    },
    "categoryIds": [
      "quantity",
      "gift"
    ],
    "surface": "coral"
  },
  {
    "id": "P03",
    "slug": "beli-x-percuma-y",
    "name": {
      "ms": "Beli X Percuma Y",
      "en": "Buy X Free Y",
      "zh": "买X送Y"
    },
    "description": {
      "ms": "Beli kuantiti tertentu, dapat ganjaran percuma.",
      "en": "Buy a set quantity, get a free reward.",
      "zh": "购买指定数量，获免费赠品。"
    },
    "example": {
      "ms": "Beli 3, percuma 1",
      "en": "Buy 3, get 1 free",
      "zh": "买3送1"
    },
    "categoryIds": [
      "quantity",
      "gift"
    ],
    "surface": "navy"
  },
  {
    "id": "P04",
    "slug": "pilih-padankan",
    "name": {
      "ms": "Pilih & Padankan",
      "en": "Mix & Match",
      "zh": "自由搭配"
    },
    "description": {
      "ms": "Pelanggan pilih mana-mana produk dari senarai untuk buat set sendiri.",
      "en": "Customers pick any products from a list to build their own set.",
      "zh": "顾客从清单中自选商品组成套装。"
    },
    "example": {
      "ms": "Pilih 2 kuih apa saja RM3.00",
      "en": "Pick any 2 kuih for RM3.00",
      "zh": "任选2个糕点 RM3.00"
    },
    "categoryIds": [
      "bundle",
      "custom_selection"
    ],
    "surface": "cream"
  },
  {
    "id": "P05",
    "slug": "tambah-murah",
    "name": {
      "ms": "Tambah Murah",
      "en": "Add-on Deal",
      "zh": "加购优惠"
    },
    "description": {
      "ms": "Tambah produk lain pada harga istimewa bila beli produk utama.",
      "en": "Add another product at a special price with a main purchase.",
      "zh": "购买主商品时以特价加购其他商品。"
    },
    "example": {
      "ms": "Tambah RM1.50 untuk Teh Ais",
      "en": "Add RM1.50 for Iced Tea",
      "zh": "加 RM1.50 购冰茶"
    },
    "categoryIds": [
      "discount",
      "bundle"
    ],
    "surface": "black"
  },
  {
    "id": "P06",
    "slug": "beli-banyak-jimat",
    "name": {
      "ms": "Beli Banyak, Jimat",
      "en": "Quantity Discount",
      "zh": "多买多省"
    },
    "description": {
      "ms": "Harga seunit lebih murah bila beli kuantiti lebih banyak.",
      "en": "Lower per-unit price when buying more.",
      "zh": "买得越多单价越低。"
    },
    "example": {
      "ms": "3 keping RM10 (biasa RM4 sekeping)",
      "en": "3 for RM10 (normally RM4 each)",
      "zh": "3件 RM10（单价 RM4）"
    },
    "categoryIds": [
      "quantity",
      "discount"
    ],
    "surface": "orange"
  },
  {
    "id": "P07",
    "slug": "hadiah-percuma",
    "name": {
      "ms": "Hadiah Percuma",
      "en": "Free Gift",
      "zh": "免费赠品"
    },
    "description": {
      "ms": "Hadiah percuma apabila pembelian memenuhi syarat.",
      "en": "A free gift when the purchase qualifies.",
      "zh": "符合条件即送免费赠品。"
    },
    "example": {
      "ms": "Belanja RM30, free beg kecil",
      "en": "Spend RM30, get a small bag",
      "zh": "消费 RM30 送小包"
    },
    "categoryIds": [
      "gift",
      "customer_acquisition"
    ],
    "surface": "coral"
  },
  {
    "id": "P08",
    "slug": "jualan-kilat",
    "name": {
      "ms": "Jualan Kilat",
      "en": "Flash Sale",
      "zh": "闪购"
    },
    "description": {
      "ms": "Diskaun sebenar dalam masa singkat yang ditetapkan.",
      "en": "A genuine discount within a fixed short window.",
      "zh": "限时短窗口内的真实折扣。"
    },
    "example": {
      "ms": "2 jam saja: semua burger -20%",
      "en": "2 hours only: all burgers 20% off",
      "zh": "仅2小时：汉堡8折"
    },
    "categoryIds": [
      "time_based",
      "discount"
    ],
    "surface": "navy"
  }
] as const;
