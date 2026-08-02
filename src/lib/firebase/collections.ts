export const COLLECTIONS = {
  users: "users",
  roles: "roles",
  permissions: "permissions",
  branches: "branches",
  customers: "customers",
  suppliers: "suppliers",
  purchases: "purchases",
  products: "products",
  categories: "categories",
  inventory: "inventory",
  stock_transactions: "stock_transactions",
  quotations: "quotations",
  proforma_invoices: "proforma_invoices",
  sales_orders: "sales_orders",
  payments: "payments",
  receipts: "receipts",
  installment_plans: "installment_plans",
  cash_closes: "cash_closes",
  audit_logs: "audit_logs",
  settings: "settings",
} as const;

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];

/** Document IDs within the settings collection */
export const SETTINGS_DOCS = {
  company: "company",
} as const;
