/**
 * DEV prototype entry. The calculator lives in the common scene module
 * so the lab and the live portrait tables share one authority.
 */
export {
  CARD_ASPECT,
  CARD_SOURCE_HEIGHT,
  CARD_SOURCE_WIDTH,
  F42A_EXPERIMENTAL_DEFAULTS,
  cardWidth,
  commonTableRequestForScene,
  defaultGeometryRequest,
  hudRowsFor,
  resolveF42aGeometry
} from '../../scene/commonTableGeometry';
export type {
  F42aGeometry,
  F42aGeometryRequest,
  F42aModality,
  Point,
  Rect
} from '../../scene/commonTableGeometry';
