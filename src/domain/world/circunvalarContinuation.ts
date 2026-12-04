// Both OSM ways have three motor lanes and a two-way cycle lane on the left.
// The simulated cycle width is an estimate within the existing GIS footprint.
export const CIRCUNVALAR_CONTINUATION = {
  lanes: 3,
  cycleWidthM: 2,
  segments: [
    {
      roadId: "road_osm_375279944",
      nextRoadId: "road_osm_375279945",
      crossings: [
        { roadId: "road_osm_375279944", nodeId: "node_375279944_0_3" }, // OSM 10273752371
        { roadId: "road_osm_76460685", nodeId: "node_76460685_0_2" }, // OSM 10273752370
      ],
    },
    {
      roadId: "road_osm_375279945",
      nextRoadId: "road_osm_541950713",
      crossings: [
        { roadId: "road_osm_375279945", nodeId: "node_375279945_0_3" }, // OSM 10287853326
      ],
    },
  ],
} as const;
