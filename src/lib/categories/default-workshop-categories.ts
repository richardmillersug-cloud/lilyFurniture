import type { DefaultCategoryParent } from "@/lib/categories/default-categories";

/**
 * Standard units of measure for workshop / raw materials.
 * Display label → stored unit value.
 */
export const RAW_MATERIAL_UNITS = [
  { value: "PCS", label: "Pieces (PCS)" },
  { value: "Sheets", label: "Sheets" },
  { value: "M", label: "Meters (M)" },
  { value: "Rolls", label: "Rolls" },
  { value: "KG", label: "Kilograms (KG)" },
  { value: "L", label: "Litres (L)" },
  { value: "Boxes", label: "Boxes" },
  { value: "Pairs", label: "Pairs" },
  { value: "Sets", label: "Sets" },
  { value: "Bags", label: "Bags" },
] as const;

export type RawMaterialUnit = (typeof RAW_MATERIAL_UNITS)[number]["value"];

function child(
  parentSlug: string,
  name: string,
  defaultUnit: RawMaterialUnit,
): { name: string; slug: string; defaultUnit: RawMaterialUnit } {
  const leaf = name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return {
    name,
    slug: `${parentSlug}-${leaf}`,
    defaultUnit,
  };
}

/** Default workshop (raw material) categories with recommended UOM per subcategory. */
export const DEFAULT_WORKSHOP_CATEGORIES: DefaultCategoryParent[] = [
  {
    name: "Timber & Wood",
    slug: "timber-wood",
    children: [
      child("timber-wood", "Hardwood", "M"),
      child("timber-wood", "Softwood", "M"),
      child("timber-wood", "Mahogany", "M"),
      child("timber-wood", "Mvule", "M"),
      child("timber-wood", "Pine", "M"),
      child("timber-wood", "Cypress", "M"),
      child("timber-wood", "Eucalyptus", "M"),
      child("timber-wood", "MDF", "Sheets"),
      child("timber-wood", "HDF", "Sheets"),
      child("timber-wood", "Plywood", "Sheets"),
      child("timber-wood", "Blockboard", "Sheets"),
      child("timber-wood", "Chipboard", "Sheets"),
      child("timber-wood", "Veneer", "Sheets"),
      child("timber-wood", "Timber Boards", "Sheets"),
    ],
  },
  {
    name: "Foam",
    slug: "foam",
    children: [
      child("foam", "High Density Foam", "Rolls"),
      child("foam", "Medium Density Foam", "Rolls"),
      child("foam", "Low Density Foam", "Rolls"),
      child("foam", "Rebond Foam", "Rolls"),
      child("foam", "Memory Foam", "Rolls"),
      child("foam", "Cushion Foam", "Rolls"),
      child("foam", "Mattress Foam", "Rolls"),
    ],
  },
  {
    name: "Fabrics & Upholstery",
    slug: "fabrics-upholstery",
    children: [
      child("fabrics-upholstery", "Fabric", "M"),
      child("fabrics-upholstery", "Velvet", "M"),
      child("fabrics-upholstery", "Leather", "M"),
      child("fabrics-upholstery", "Artificial Leather", "M"),
      child("fabrics-upholstery", "Microfiber", "M"),
      child("fabrics-upholstery", "Suede", "M"),
      child("fabrics-upholstery", "Linen", "M"),
      child("fabrics-upholstery", "Cotton", "M"),
      child("fabrics-upholstery", "Canvas", "M"),
    ],
  },
  {
    name: "Metal Materials",
    slug: "metal-materials",
    children: [
      child("metal-materials", "Steel Tubes", "M"),
      child("metal-materials", "Square Pipes", "M"),
      child("metal-materials", "Round Pipes", "M"),
      child("metal-materials", "Flat Bars", "M"),
      child("metal-materials", "Angle Bars", "M"),
      child("metal-materials", "Stainless Steel", "Sheets"),
      child("metal-materials", "Aluminium", "Sheets"),
    ],
  },
  {
    name: "Glass & Mirrors",
    slug: "glass-mirrors",
    children: [
      child("glass-mirrors", "Clear Glass", "Sheets"),
      child("glass-mirrors", "Tempered Glass", "Sheets"),
      child("glass-mirrors", "Frosted Glass", "Sheets"),
      child("glass-mirrors", "Tinted Glass", "Sheets"),
      child("glass-mirrors", "Decorative Glass", "Sheets"),
      child("glass-mirrors", "Mirrors", "Sheets"),
    ],
  },
  {
    name: "Hardware & Furniture Fittings",
    slug: "hardware-furniture-fittings",
    children: [
      child("hardware-furniture-fittings", "Hinges", "Pairs"),
      child("hardware-furniture-fittings", "Drawer Slides", "Pairs"),
      child("hardware-furniture-fittings", "Handles", "PCS"),
      child("hardware-furniture-fittings", "Knobs", "PCS"),
      child("hardware-furniture-fittings", "Locks", "PCS"),
      child("hardware-furniture-fittings", "Shelf Supports", "PCS"),
      child("hardware-furniture-fittings", "Brackets", "PCS"),
      child("hardware-furniture-fittings", "Castor Wheels", "PCS"),
      child("hardware-furniture-fittings", "Gas Springs", "PCS"),
    ],
  },
  {
    name: "Fasteners",
    slug: "fasteners",
    children: [
      child("fasteners", "Wood Screws", "Boxes"),
      child("fasteners", "Machine Screws", "Boxes"),
      child("fasteners", "Bolts", "Boxes"),
      child("fasteners", "Nuts", "Boxes"),
      child("fasteners", "Washers", "Boxes"),
      child("fasteners", "Nails", "KG"),
      child("fasteners", "Rivets", "Boxes"),
      child("fasteners", "Staples", "Boxes"),
    ],
  },
  {
    name: "Adhesives & Chemicals",
    slug: "adhesives-chemicals",
    children: [
      child("adhesives-chemicals", "Wood Glue", "L"),
      child("adhesives-chemicals", "Contact Adhesive", "L"),
      child("adhesives-chemicals", "PVC Glue", "L"),
      child("adhesives-chemicals", "Silicone", "L"),
      child("adhesives-chemicals", "Epoxy", "L"),
      child("adhesives-chemicals", "Wood Filler", "L"),
      child("adhesives-chemicals", "Hardener", "L"),
      child("adhesives-chemicals", "Paint Thinner", "L"),
    ],
  },
  {
    name: "Paints & Finishes",
    slug: "paints-finishes",
    children: [
      child("paints-finishes", "Primer", "L"),
      child("paints-finishes", "Wood Stain", "L"),
      child("paints-finishes", "Gloss Paint", "L"),
      child("paints-finishes", "Matte Paint", "L"),
      child("paints-finishes", "Varnish", "L"),
      child("paints-finishes", "Lacquer", "L"),
      child("paints-finishes", "Polyurethane", "L"),
      child("paints-finishes", "Wax Polish", "L"),
    ],
  },
  {
    name: "Edge Banding & Decorative Trim",
    slug: "edge-banding-decorative-trim",
    children: [
      child("edge-banding-decorative-trim", "PVC Edge Banding", "M"),
      child("edge-banding-decorative-trim", "ABS Edge Banding", "M"),
      child("edge-banding-decorative-trim", "Veneer Edge Banding", "M"),
      child("edge-banding-decorative-trim", "Decorative Trim", "M"),
      child("edge-banding-decorative-trim", "Chrome Trim", "M"),
      child("edge-banding-decorative-trim", "Wooden Mouldings", "M"),
    ],
  },
  {
    name: "Packaging Materials",
    slug: "packaging-materials",
    children: [
      child("packaging-materials", "Cartons", "PCS"),
      child("packaging-materials", "Bubble Wrap", "Rolls"),
      child("packaging-materials", "Foam Sheets", "Sheets"),
      child("packaging-materials", "Stretch Film", "Rolls"),
      child("packaging-materials", "Shrink Wrap", "Rolls"),
      child("packaging-materials", "Packing Tape", "Rolls"),
      child("packaging-materials", "Labels", "PCS"),
      child("packaging-materials", "Plastic Bags", "Bags"),
    ],
  },
  {
    name: "Mattress Materials",
    slug: "mattress-materials",
    children: [
      child("mattress-materials", "Spring Units", "Sets"),
      child("mattress-materials", "Pocket Springs", "Sets"),
      child("mattress-materials", "Foam Layers", "Sheets"),
      child("mattress-materials", "Quilt Fabric", "M"),
      child("mattress-materials", "Mattress Fabric", "M"),
      child("mattress-materials", "Binding Tape", "M"),
      child("mattress-materials", "Zippers", "PCS"),
    ],
  },
  {
    name: "Sewing & Upholstery Supplies",
    slug: "sewing-upholstery-supplies",
    children: [
      child("sewing-upholstery-supplies", "Sewing Thread", "Rolls"),
      child("sewing-upholstery-supplies", "Upholstery Thread", "Rolls"),
      child("sewing-upholstery-supplies", "Needles", "PCS"),
      child("sewing-upholstery-supplies", "Buttons", "PCS"),
      child("sewing-upholstery-supplies", "Velcro", "M"),
      child("sewing-upholstery-supplies", "Zippers", "PCS"),
      child("sewing-upholstery-supplies", "Elastic", "M"),
      child("sewing-upholstery-supplies", "Piping Cord", "M"),
    ],
  },
  {
    name: "Electrical Components",
    slug: "electrical-components",
    children: [
      child("electrical-components", "LED Lights", "PCS"),
      child("electrical-components", "Switches", "PCS"),
      child("electrical-components", "Sockets", "PCS"),
      child("electrical-components", "Power Cables", "M"),
      child("electrical-components", "Chargers", "PCS"),
      child("electrical-components", "Transformers", "PCS"),
    ],
  },
  {
    name: "Consumables",
    slug: "consumables",
    children: [
      child("consumables", "Sandpaper", "Sheets"),
      child("consumables", "Grinding Discs", "PCS"),
      child("consumables", "Cutting Blades", "PCS"),
      child("consumables", "Saw Blades", "PCS"),
      child("consumables", "Brushes", "PCS"),
      child("consumables", "Rollers", "PCS"),
      child("consumables", "Cleaning Cloths", "PCS"),
      child("consumables", "Gloves", "Pairs"),
      child("consumables", "Masking Tape", "Rolls"),
    ],
  },
  {
    name: "Workshop Tools & Equipment",
    slug: "workshop-tools-equipment",
    children: [
      child("workshop-tools-equipment", "Drill Bits", "PCS"),
      child("workshop-tools-equipment", "Router Bits", "PCS"),
      child("workshop-tools-equipment", "Clamps", "PCS"),
      child("workshop-tools-equipment", "Measuring Tape", "PCS"),
      child("workshop-tools-equipment", "Screwdrivers", "PCS"),
      child("workshop-tools-equipment", "Hammers", "PCS"),
      child("workshop-tools-equipment", "Spanners", "PCS"),
      child("workshop-tools-equipment", "Hand Tools", "PCS"),
    ],
  },
  {
    name: "Plastic Components",
    slug: "plastic-components",
    children: [
      child("plastic-components", "Plastic Legs", "PCS"),
      child("plastic-components", "Plastic Caps", "PCS"),
      child("plastic-components", "Plastic Connectors", "PCS"),
      child("plastic-components", "Plastic Handles", "PCS"),
      child("plastic-components", "Plastic Feet", "PCS"),
    ],
  },
  {
    name: "Rubber Components",
    slug: "rubber-components",
    children: [
      child("rubber-components", "Rubber Feet", "PCS"),
      child("rubber-components", "Rubber Stoppers", "PCS"),
      child("rubber-components", "Rubber Pads", "PCS"),
      child("rubber-components", "Rubber Wheels", "PCS"),
    ],
  },
  {
    name: "Furniture Legs & Bases",
    slug: "furniture-legs-bases",
    children: [
      child("furniture-legs-bases", "Wooden Legs", "PCS"),
      child("furniture-legs-bases", "Metal Legs", "PCS"),
      child("furniture-legs-bases", "Plastic Legs", "PCS"),
      child("furniture-legs-bases", "Sofa Legs", "PCS"),
      child("furniture-legs-bases", "Table Bases", "PCS"),
    ],
  },
  {
    name: "Cushion & Filling Materials",
    slug: "cushion-filling-materials",
    children: [
      child("cushion-filling-materials", "Polyester Fiber", "Bags"),
      child("cushion-filling-materials", "Dacron", "Bags"),
      child("cushion-filling-materials", "Cotton Wadding", "Bags"),
      child("cushion-filling-materials", "Pillow Filling", "Bags"),
      child("cushion-filling-materials", "Cushion Inserts", "PCS"),
    ],
  },
];
