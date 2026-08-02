/** Default top-level categories and subcategories for the finished-goods (Stock) catalog. */

export type DefaultCategoryChild = {
  name: string;
  slug: string;
  /** Suggested stock unit for raw materials (e.g. PCS, M, Sheets). */
  defaultUnit?: string;
};

export type DefaultCategoryParent = {
  name: string;
  slug: string;
  children: DefaultCategoryChild[];
};

export const DEFAULT_FINISHED_CATEGORIES: DefaultCategoryParent[] = [
  {
    name: "Living Room",
    slug: "living-room",
    children: [
      { name: "Sofa Sets", slug: "living-room-sofa-sets" },
      { name: "Corner Sofas", slug: "living-room-corner-sofas" },
      { name: "Recliners", slug: "living-room-recliners" },
      { name: "Coffee Tables", slug: "living-room-coffee-tables" },
      { name: "TV Stands", slug: "living-room-tv-stands" },
      { name: "Side Tables", slug: "living-room-side-tables" },
      { name: "Console Tables", slug: "living-room-console-tables" },
    ],
  },
  {
    name: "Bedroom",
    slug: "bedroom",
    children: [
      { name: "Beds", slug: "bedroom-beds" },
      { name: "Wardrobes", slug: "bedroom-wardrobes" },
      { name: "Dressing Tables", slug: "bedroom-dressing-tables" },
      { name: "Bedside Tables", slug: "bedroom-bedside-tables" },
      { name: "Chest of Drawers", slug: "bedroom-chest-of-drawers" },
    ],
  },
  {
    name: "Dining Room",
    slug: "dining-room",
    children: [
      { name: "Dining Tables", slug: "dining-room-dining-tables" },
      { name: "Dining Chairs", slug: "dining-room-dining-chairs" },
      { name: "Dining Sets", slug: "dining-room-dining-sets" },
    ],
  },
  {
    name: "Office Furniture",
    slug: "office-furniture",
    children: [
      { name: "Executive Desks", slug: "office-furniture-executive-desks" },
      { name: "Office Chairs", slug: "office-furniture-office-chairs" },
      { name: "Filing Cabinets", slug: "office-furniture-filing-cabinets" },
      { name: "Conference Tables", slug: "office-furniture-conference-tables" },
    ],
  },
];

/** @deprecated Use DEFAULT_FINISHED_CATEGORIES */
export const DEFAULT_CATEGORIES = DEFAULT_FINISHED_CATEGORIES;
