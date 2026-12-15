export { PlacasTable } from './components/placas-table'
export { PlacasMapView } from './components/placas-map-view'
export { PlacaFormDialog } from './components/placa-form-dialog'
export { DeletePlacaDialog } from './components/delete-placa-dialog'
export {
  useCreatePlaca,
  useDeletePlaca,
  usePlacas,
  useUpdatePlaca,
} from './hooks/use-placas'
export { placaKeys } from './hooks/keys'
export type {
  CreatePlacaPayload,
  FetchPlacasParams,
  Placa,
  PlacasResponse,
  UpdatePlacaPayload,
} from './types'
