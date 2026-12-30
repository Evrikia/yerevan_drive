import { buildRoads, type RoadInput } from './RoadMeshBuilder'
self.onmessage = ({ data }: { data: RoadInput }) => {
  const built = buildRoads(data)
  self.postMessage(built, { transfer: Object.values(built.layers).map((v) => v.buffer) })
}
