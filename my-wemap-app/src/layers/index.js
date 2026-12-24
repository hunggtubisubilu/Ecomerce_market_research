import {
  registerWardsLayer,
  setPopulationVisibility,
  setProvinceVisibility,
  setWardsVisibility,
} from './wardsLayer'
import { registerRoadsLayer, setRoadsVisibility } from './roadsLayer'
import { registerPoiLayer, setPoiVisibility } from './poiLayer'
import { registerCompaniesLayer, setCompaniesVisibility } from './companiesLayer'

/**
 * Điểm tích hợp chung cho cả 6 lớp dữ liệu theo Description.txt.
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
    case 'province':
      setProvinceVisibility(map, visible)
      break
    case 'wards':
      setWardsVisibility(map, visible)
      break
    case 'population':
      setPopulationVisibility(map, visible)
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
