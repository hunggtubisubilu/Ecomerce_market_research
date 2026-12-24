import { registerWardsLayer, setWardsVisibility } from './wardsLayer'
import { registerRoadsLayer, setRoadsVisibility } from './roadsLayer'
import { registerPoiLayer, setPoiVisibility } from './poiLayer'
import { registerCompaniesLayer, setCompaniesVisibility } from './companiesLayer'

/**
 * Điểm tích hợp chung cho cả 4 module layer.
 * App.vue chỉ cần gọi registerAllLayers(map, { onSelectWard }) sau sự kiện map.on('load').
 */
export async function registerAllLayers(map, callbacks = {}) {
  const [wards, roads, pois, companies] = await Promise.all([
    registerWardsLayer(map, callbacks.onSelectWard),
    registerRoadsLayer(map),
    registerPoiLayer(map),
    registerCompaniesLayer(map, {
      onPinLocation: callbacks.onPinLocation,
      onRouteTo: callbacks.onRouteTo,
    }),
  ])

  return { wards, roads, pois, companies }
}

export function toggleLayerVisibility(map, layerKey, visible) {
  switch (layerKey) {
    case 'wards':
      setWardsVisibility(map, visible)
      break
    case 'roads':
      setRoadsVisibility(map, visible)
      break
    case 'pois':
      setPoiVisibility(map, visible)
      break
    case 'companies':
      setCompaniesVisibility(map, visible)
      break
  }
}
