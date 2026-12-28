-- PRD I4: when the owner disables `blockNegativeStock`, stock is allowed to go negative.
-- The application layer (with the setting) decides whether negative stock is blocked.
ALTER TABLE "material_stocks" DROP CONSTRAINT IF EXISTS "chk_material_stocks_qty_nonnegative";
