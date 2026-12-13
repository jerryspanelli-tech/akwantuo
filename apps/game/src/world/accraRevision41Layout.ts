import type { MapPoint } from "./greaterAccraLayout";

export type AccraRevision41RoadPath = Readonly<{
  roadSegmentId: string;
  name: string;
  widthM: number;
  playableInFirstRelease: boolean;
  designNote: string;
  points: readonly MapPoint[];
}>;

export const ACCRA_REVISION_41_MAP_EXTENT = {
  "minX": -1412.53,
  "maxX": 1412.53,
  "minZ": -1085.5,
  "maxZ": 1085.5,
  "width": 2825.06,
  "depth": 2171
} as const;
export const ACCRA_REVISION_41_REGION_ANCHORS = [
  {
    "regionId": "airport-city",
    "x": -202.61,
    "z": 463.07
  },
  {
    "regionId": "east-legon",
    "x": -29.47,
    "z": 198.38
  },
  {
    "regionId": "osu",
    "x": -220.8,
    "z": 707.48
  },
  {
    "regionId": "labadi",
    "x": 168.53,
    "z": 766.98
  },
  {
    "regionId": "tema-community-one",
    "x": 10.53,
    "z": 868.98
  },
  {
    "regionId": "dansoman",
    "x": -1291.64,
    "z": 686.08
  },
  {
    "regionId": "kaneshie",
    "x": -1072.47,
    "z": 502.48
  },
  {
    "regionId": "achimota",
    "x": -1059.47,
    "z": 41.25
  },
  {
    "regionId": "central-accra",
    "x": -560.59,
    "z": 527.97
  },
  {
    "regionId": "ridge-adabraka",
    "x": -554.97,
    "z": 339.81
  }
] as const;
export const ACCRA_REVISION_41_SIGNALIZED_CROSSINGS = [
  {
    "id": "dzorwulu-airport-link",
    "x": -267.47,
    "z": 324.5
  },
  {
    "id": "nima-commercial-loop",
    "x": -377.47,
    "z": 254.5
  },
  {
    "id": "osu-commercial-loop",
    "x": -307.47,
    "z": 624.5
  },
  {
    "id": "east-legon-west-east-spine",
    "x": 42.53,
    "z": 384.5
  }
] as const;
export const ACCRA_REVISION_41_ROAD_PATHS: readonly AccraRevision41RoadPath[] = [
  {
    "roadSegmentId": "west-east-spine",
    "name": "ROAD_WEST_EAST_SPINE",
    "widthM": 9.4,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -1377.47,
        "z": 384.5
      },
      {
        "x": -1326.93,
        "z": 389.96
      },
      {
        "x": -1282.51,
        "z": 394.86
      },
      {
        "x": -1238.06,
        "z": 399.59
      },
      {
        "x": -1187.47,
        "z": 404.5
      },
      {
        "x": -1136.96,
        "z": 408.92
      },
      {
        "x": -1092.51,
        "z": 412.42
      },
      {
        "x": -1048.04,
        "z": 415.71
      },
      {
        "x": -997.47,
        "z": 419.5
      },
      {
        "x": -944.27,
        "z": 423.57
      },
      {
        "x": -897.48,
        "z": 427.11
      },
      {
        "x": -850.69,
        "z": 430.59
      },
      {
        "x": -797.47,
        "z": 434.5
      },
      {
        "x": -741.63,
        "z": 439.09
      },
      {
        "x": -692.54,
        "z": 443.49
      },
      {
        "x": -643.42,
        "z": 447.14
      },
      {
        "x": -587.47,
        "z": 449.5
      },
      {
        "x": -526.22,
        "z": 450.93
      },
      {
        "x": -472.31,
        "z": 451.22
      },
      {
        "x": -418.48,
        "z": 449.41
      },
      {
        "x": -357.47,
        "z": 444.5
      },
      {
        "x": -298.53,
        "z": 436.74
      },
      {
        "x": -247.11,
        "z": 427.06
      },
      {
        "x": -195.87,
        "z": 416.1
      },
      {
        "x": -137.47,
        "z": 404.5
      },
      {
        "x": -78.98,
        "z": 393.61
      },
      {
        "x": -27.58,
        "z": 383.84
      },
      {
        "x": 23.87,
        "z": 374.39
      },
      {
        "x": 82.53,
        "z": 364.5
      },
      {
        "x": 139.62,
        "z": 355.79
      },
      {
        "x": 189.93,
        "z": 348.85
      },
      {
        "x": 240.29,
        "z": 342.24
      },
      {
        "x": 297.53,
        "z": 334.5
      }
    ]
  },
  {
    "roadSegmentId": "north-south-central",
    "name": "ROAD_NORTH_SOUTH_CENTRAL",
    "widthM": 9.4,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -657.47,
        "z": 884.5
      },
      {
        "x": -652.42,
        "z": 841.89
      },
      {
        "x": -648.18,
        "z": 804.4
      },
      {
        "x": -643.59,
        "z": 766.96
      },
      {
        "x": -637.47,
        "z": 724.5
      },
      {
        "x": -630.56,
        "z": 681.74
      },
      {
        "x": -623.88,
        "z": 644.24
      },
      {
        "x": -616.5,
        "z": 606.86
      },
      {
        "x": -607.47,
        "z": 564.5
      },
      {
        "x": -597.31,
        "z": 521.82
      },
      {
        "x": -587.34,
        "z": 484.53
      },
      {
        "x": -577.44,
        "z": 447.22
      },
      {
        "x": -567.47,
        "z": 404.5
      },
      {
        "x": -558.21,
        "z": 359.51
      },
      {
        "x": -550.8,
        "z": 319.8
      },
      {
        "x": -544.23,
        "z": 279.94
      },
      {
        "x": -537.47,
        "z": 234.5
      },
      {
        "x": -531.23,
        "z": 186.73
      },
      {
        "x": -526.71,
        "z": 144.6
      },
      {
        "x": -522.57,
        "z": 102.42
      },
      {
        "x": -517.47,
        "z": 54.5
      },
      {
        "x": -512.24,
        "z": 9.26
      },
      {
        "x": -507.55,
        "z": -30.51
      },
      {
        "x": -502.82,
        "z": -70.27
      },
      {
        "x": -497.47,
        "z": -115.5
      }
    ]
  },
  {
    "roadSegmentId": "commercial-loop",
    "name": "ROAD_COMMERCIAL_LOOP",
    "widthM": 9.4,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -857.47,
        "z": 524.5
      },
      {
        "x": -835.82,
        "z": 477.63
      },
      {
        "x": -818.58,
        "z": 435.13
      },
      {
        "x": -798.29,
        "z": 394.81
      },
      {
        "x": -767.47,
        "z": 354.5
      },
      {
        "x": -726.77,
        "z": 314.87
      },
      {
        "x": -686.24,
        "z": 284.65
      },
      {
        "x": -641.32,
        "z": 261.86
      },
      {
        "x": -587.47,
        "z": 244.5
      },
      {
        "x": -532.37,
        "z": 234.93
      },
      {
        "x": -482.67,
        "z": 235.06
      },
      {
        "x": -432.87,
        "z": 242.42
      },
      {
        "x": -377.47,
        "z": 254.5
      },
      {
        "x": -321.47,
        "z": 265.46
      },
      {
        "x": -271.17,
        "z": 277.05
      },
      {
        "x": -226.52,
        "z": 297.36
      },
      {
        "x": -187.47,
        "z": 334.5
      },
      {
        "x": -163.98,
        "z": 374.84
      },
      {
        "x": -153.29,
        "z": 416.19
      },
      {
        "x": -154.69,
        "z": 459.19
      },
      {
        "x": -167.47,
        "z": 504.5
      },
      {
        "x": -191.15,
        "z": 547.42
      },
      {
        "x": -222.64,
        "z": 578.66
      },
      {
        "x": -261.54,
        "z": 602.82
      },
      {
        "x": -307.47,
        "z": 624.5
      },
      {
        "x": -365.58,
        "z": 645.27
      },
      {
        "x": -419.56,
        "z": 654.75
      },
      {
        "x": -475,
        "z": 656.61
      },
      {
        "x": -537.47,
        "z": 654.5
      },
      {
        "x": -600.62,
        "z": 650.91
      },
      {
        "x": -656.18,
        "z": 643.66
      },
      {
        "x": -709.89,
        "z": 629.34
      },
      {
        "x": -767.47,
        "z": 604.5
      },
      {
        "x": -794.27,
        "z": 587.4
      },
      {
        "x": -815.01,
        "z": 568.22
      },
      {
        "x": -834.48,
        "z": 547.18
      },
      {
        "x": -857.47,
        "z": 524.5
      }
    ]
  },
  {
    "roadSegmentId": "airport-link",
    "name": "ROAD_AIRPORT_LINK",
    "widthM": 9.4,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -337.47,
        "z": 404.5
      },
      {
        "x": -318.99,
        "z": 383.09
      },
      {
        "x": -302.85,
        "z": 364.15
      },
      {
        "x": -286.53,
        "z": 345.39
      },
      {
        "x": -267.47,
        "z": 324.5
      },
      {
        "x": -248.95,
        "z": 305.76
      },
      {
        "x": -232.06,
        "z": 289.87
      },
      {
        "x": -215.38,
        "z": 273.79
      },
      {
        "x": -197.47,
        "z": 254.5
      },
      {
        "x": -180.19,
        "z": 234.23
      },
      {
        "x": -165.57,
        "z": 215.89
      },
      {
        "x": -151.91,
        "z": 196.86
      },
      {
        "x": -137.47,
        "z": 174.5
      },
      {
        "x": -122.72,
        "z": 148.7
      },
      {
        "x": -111.18,
        "z": 125.22
      },
      {
        "x": -100.29,
        "z": 101.37
      },
      {
        "x": -87.47,
        "z": 74.5
      }
    ]
  },
  {
    "roadSegmentId": "coastal-boulevard",
    "name": "ROAD_COASTAL_BOULEVARD",
    "widthM": 9.4,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -397.47,
        "z": 984.5
      },
      {
        "x": -381.28,
        "z": 952.68
      },
      {
        "x": -366.86,
        "z": 924.79
      },
      {
        "x": -352.75,
        "z": 896.75
      },
      {
        "x": -337.47,
        "z": 864.5
      },
      {
        "x": -324.72,
        "z": 832.21
      },
      {
        "x": -315.14,
        "z": 803.01
      },
      {
        "x": -304.23,
        "z": 774.55
      },
      {
        "x": -287.47,
        "z": 744.5
      },
      {
        "x": -267.85,
        "z": 716.41
      },
      {
        "x": -248.4,
        "z": 693.05
      },
      {
        "x": -225.98,
        "z": 672.92
      },
      {
        "x": -197.47,
        "z": 654.5
      },
      {
        "x": -165.26,
        "z": 639.27
      },
      {
        "x": -134.92,
        "z": 630.32
      },
      {
        "x": -103.35,
        "z": 625.96
      },
      {
        "x": -67.47,
        "z": 624.5
      },
      {
        "x": -27.06,
        "z": 627.08
      },
      {
        "x": 8.01,
        "z": 634.55
      },
      {
        "x": 42.84,
        "z": 644.49
      },
      {
        "x": 82.53,
        "z": 654.5
      },
      {
        "x": 130.49,
        "z": 664.83
      },
      {
        "x": 172.59,
        "z": 674.22
      },
      {
        "x": 214.66,
        "z": 683.75
      },
      {
        "x": 262.53,
        "z": 694.5
      }
    ]
  },
  {
    "roadSegmentId": "nima-achimota-link",
    "name": "ROAD_NIMA_ACHIMOTA_LINK",
    "widthM": 9.4,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -1057.47,
        "z": 244.5
      },
      {
        "x": -1017.78,
        "z": 227.91
      },
      {
        "x": -983.06,
        "z": 212.84
      },
      {
        "x": -948.05,
        "z": 198.59
      },
      {
        "x": -907.47,
        "z": 184.5
      },
      {
        "x": -862.88,
        "z": 171.48
      },
      {
        "x": -823.16,
        "z": 161.84
      },
      {
        "x": -783.09,
        "z": 153.53
      },
      {
        "x": -737.47,
        "z": 144.5
      },
      {
        "x": -689.81,
        "z": 135.22
      },
      {
        "x": -647.76,
        "z": 127.77
      },
      {
        "x": -605.57,
        "z": 121.18
      },
      {
        "x": -557.47,
        "z": 114.5
      },
      {
        "x": -504.38,
        "z": 108.1
      },
      {
        "x": -457.58,
        "z": 103.54
      },
      {
        "x": -410.72,
        "z": 99.46
      },
      {
        "x": -357.47,
        "z": 94.5
      }
    ]
  },
  {
    "roadSegmentId": "western-connector",
    "name": "ROAD_WESTERN_CONNECTOR",
    "widthM": 9.4,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -1337.47,
        "z": 684.5
      },
      {
        "x": -1300.22,
        "z": 665.88
      },
      {
        "x": -1267.47,
        "z": 649.5
      },
      {
        "x": -1234.72,
        "z": 633.12
      },
      {
        "x": -1197.47,
        "z": 614.5
      },
      {
        "x": -1160.38,
        "z": 595.55
      },
      {
        "x": -1127.88,
        "z": 578.64
      },
      {
        "x": -1095.18,
        "z": 562.16
      },
      {
        "x": -1057.47,
        "z": 544.5
      },
      {
        "x": -1017.99,
        "z": 527.52
      },
      {
        "x": -982.85,
        "z": 513.59
      },
      {
        "x": -947.52,
        "z": 500.12
      },
      {
        "x": -907.47,
        "z": 484.5
      }
    ]
  },
  {
    "roadSegmentId": "tema-eastern-link",
    "name": "ROAD_TEMA_EASTERN_LINK",
    "widthM": 9.4,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 62.53,
        "z": 584.5
      },
      {
        "x": 152.53,
        "z": 644.5
      },
      {
        "x": 217.53,
        "z": 689.5
      },
      {
        "x": 252.53,
        "z": 719.5
      },
      {
        "x": 262.53,
        "z": 729.5
      }
    ]
  },
  {
    "roadSegmentId": "secondary-00",
    "name": "ROAD_SECONDARY_00",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -1287.47,
        "z": 384.5
      },
      {
        "x": -1137.47,
        "z": 364.5
      },
      {
        "x": -997.47,
        "z": 284.5
      },
      {
        "x": -867.47,
        "z": 214.5
      },
      {
        "x": -737.47,
        "z": 114.5
      }
    ]
  },
  {
    "roadSegmentId": "secondary-01",
    "name": "ROAD_SECONDARY_01",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -1057.47,
        "z": 594.5
      },
      {
        "x": -867.47,
        "z": 554.5
      },
      {
        "x": -687.47,
        "z": 504.5
      },
      {
        "x": -517.47,
        "z": 464.5
      },
      {
        "x": -317.47,
        "z": 424.5
      },
      {
        "x": -117.47,
        "z": 394.5
      }
    ]
  },
  {
    "roadSegmentId": "secondary-02",
    "name": "ROAD_SECONDARY_02",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -837.47,
        "z": -35.5
      },
      {
        "x": -737.47,
        "z": 64.5
      },
      {
        "x": -637.47,
        "z": 164.5
      },
      {
        "x": -537.47,
        "z": 264.5
      },
      {
        "x": -437.47,
        "z": 364.5
      }
    ]
  },
  {
    "roadSegmentId": "secondary-03",
    "name": "ROAD_SECONDARY_03",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -237.47,
        "z": -35.5
      },
      {
        "x": -207.47,
        "z": 104.5
      },
      {
        "x": -177.47,
        "z": 244.5
      },
      {
        "x": -157.47,
        "z": 384.5
      },
      {
        "x": -107.47,
        "z": 544.5
      }
    ]
  },
  {
    "roadSegmentId": "secondary-04",
    "name": "ROAD_SECONDARY_04",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -697.47,
        "z": 714.5
      },
      {
        "x": -537.47,
        "z": 694.5
      },
      {
        "x": -357.47,
        "z": 684.5
      },
      {
        "x": -177.47,
        "z": 664.5
      },
      {
        "x": -7.47,
        "z": 644.5
      }
    ]
  },
  {
    "roadSegmentId": "secondary-05",
    "name": "ROAD_SECONDARY_05",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -937.47,
        "z": 444.5
      },
      {
        "x": -857.47,
        "z": 344.5
      },
      {
        "x": -767.47,
        "z": 244.5
      },
      {
        "x": -677.47,
        "z": 164.5
      }
    ]
  },
  {
    "roadSegmentId": "secondary-06",
    "name": "ROAD_SECONDARY_06",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -417.47,
        "z": 164.5
      },
      {
        "x": -317.47,
        "z": 224.5
      },
      {
        "x": -217.47,
        "z": 284.5
      },
      {
        "x": -97.47,
        "z": 344.5
      },
      {
        "x": 42.53,
        "z": 384.5
      }
    ]
  },
  {
    "roadSegmentId": "signature-local-loop",
    "name": "ROAD_SIGNATURE_LOCAL_LOOP",
    "widthM": 5.6,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -192.47,
        "z": 239.5
      },
      {
        "x": -191.65,
        "z": 245.11
      },
      {
        "x": -191.34,
        "z": 250.26
      },
      {
        "x": -190.34,
        "z": 255.03
      },
      {
        "x": -187.47,
        "z": 259.5
      },
      {
        "x": -179.82,
        "z": 265.2
      },
      {
        "x": -171.58,
        "z": 267.88
      },
      {
        "x": -162.52,
        "z": 268.87
      },
      {
        "x": -152.47,
        "z": 269.5
      },
      {
        "x": -140.25,
        "z": 270.42
      },
      {
        "x": -129.34,
        "z": 270.43
      },
      {
        "x": -118.75,
        "z": 268.72
      },
      {
        "x": -107.47,
        "z": 264.5
      },
      {
        "x": -99.25,
        "z": 259.77
      },
      {
        "x": -92.8,
        "z": 254.3
      },
      {
        "x": -87.43,
        "z": 247.67
      },
      {
        "x": -82.47,
        "z": 239.5
      },
      {
        "x": -77.25,
        "z": 228.34
      },
      {
        "x": -74.22,
        "z": 217.83
      },
      {
        "x": -72.81,
        "z": 206.91
      },
      {
        "x": -72.47,
        "z": 194.5
      },
      {
        "x": -72.48,
        "z": 181.87
      },
      {
        "x": -73.32,
        "z": 170.57
      },
      {
        "x": -76.23,
        "z": 159.98
      },
      {
        "x": -82.47,
        "z": 149.5
      },
      {
        "x": -88.75,
        "z": 143.14
      },
      {
        "x": -95.66,
        "z": 139.02
      },
      {
        "x": -103.48,
        "z": 136.39
      },
      {
        "x": -112.47,
        "z": 134.5
      },
      {
        "x": -125.88,
        "z": 132.72
      },
      {
        "x": -137.92,
        "z": 132.82
      },
      {
        "x": -149.74,
        "z": 135.02
      },
      {
        "x": -162.47,
        "z": 139.5
      },
      {
        "x": -171.95,
        "z": 144.08
      },
      {
        "x": -179.7,
        "z": 149.37
      },
      {
        "x": -186.34,
        "z": 155.98
      },
      {
        "x": -192.47,
        "z": 164.5
      },
      {
        "x": -197.09,
        "z": 174.31
      },
      {
        "x": -199.22,
        "z": 183.76
      },
      {
        "x": -200.46,
        "z": 193.58
      },
      {
        "x": -202.47,
        "z": 204.5
      }
    ]
  },
  {
    "roadSegmentId": "villaggio-local-access",
    "name": "ROAD_VILLAGGIO_LOCAL_ACCESS",
    "widthM": 5.2,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -252.47,
        "z": 339.5
      },
      {
        "x": -250.19,
        "z": 345.11
      },
      {
        "x": -248.48,
        "z": 350.28
      },
      {
        "x": -246.27,
        "z": 355.06
      },
      {
        "x": -242.47,
        "z": 359.5
      },
      {
        "x": -235.56,
        "z": 364.2
      },
      {
        "x": -228.54,
        "z": 366.79
      },
      {
        "x": -220.99,
        "z": 368.24
      },
      {
        "x": -212.47,
        "z": 369.5
      },
      {
        "x": -201.84,
        "z": 371.12
      },
      {
        "x": -192.35,
        "z": 371.94
      },
      {
        "x": -182.92,
        "z": 371.54
      },
      {
        "x": -172.47,
        "z": 369.5
      },
      {
        "x": -161.83,
        "z": 366.5
      },
      {
        "x": -152.58,
        "z": 362.87
      },
      {
        "x": -144.53,
        "z": 357.55
      },
      {
        "x": -137.47,
        "z": 349.5
      },
      {
        "x": -133.11,
        "z": 341.13
      },
      {
        "x": -131.23,
        "z": 332.83
      },
      {
        "x": -131.23,
        "z": 324.11
      },
      {
        "x": -132.47,
        "z": 314.5
      },
      {
        "x": -134.31,
        "z": 305.57
      },
      {
        "x": -137.05,
        "z": 297.87
      },
      {
        "x": -141.25,
        "z": 290.99
      },
      {
        "x": -147.47,
        "z": 284.5
      },
      {
        "x": -154.36,
        "z": 279.7
      },
      {
        "x": -161.36,
        "z": 276.92
      },
      {
        "x": -168.91,
        "z": 275.44
      },
      {
        "x": -177.47,
        "z": 274.5
      },
      {
        "x": -188.25,
        "z": 273.86
      },
      {
        "x": -197.81,
        "z": 274.36
      },
      {
        "x": -207.2,
        "z": 276.19
      },
      {
        "x": -217.47,
        "z": 279.5
      },
      {
        "x": -226.68,
        "z": 283.01
      },
      {
        "x": -234.64,
        "z": 286.85
      },
      {
        "x": -241.52,
        "z": 292.01
      },
      {
        "x": -247.47,
        "z": 299.5
      },
      {
        "x": -251.47,
        "z": 309.2
      },
      {
        "x": -252.34,
        "z": 318.66
      },
      {
        "x": -252.03,
        "z": 328.54
      },
      {
        "x": -252.47,
        "z": 339.5
      }
    ]
  },
  {
    "roadSegmentId": "jubilee-kanda-access",
    "name": "ROAD_JUBILEE_KANDA_ACCESS",
    "widthM": 5.2,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -347.47,
        "z": 319.5
      },
      {
        "x": -343.83,
        "z": 313.8
      },
      {
        "x": -340.89,
        "z": 308.49
      },
      {
        "x": -337.5,
        "z": 303.68
      },
      {
        "x": -332.47,
        "z": 299.5
      },
      {
        "x": -322.74,
        "z": 294.78
      },
      {
        "x": -313.34,
        "z": 292.54
      },
      {
        "x": -303.5,
        "z": 292.03
      },
      {
        "x": -292.47,
        "z": 292.5
      },
      {
        "x": -281.25,
        "z": 293.5
      },
      {
        "x": -271.43,
        "z": 295.44
      },
      {
        "x": -262.13,
        "z": 298.91
      },
      {
        "x": -252.47,
        "z": 304.5
      },
      {
        "x": -245.56,
        "z": 309.7
      },
      {
        "x": -240.14,
        "z": 315.2
      },
      {
        "x": -235.88,
        "z": 321.6
      },
      {
        "x": -232.47,
        "z": 329.5
      },
      {
        "x": -230.18,
        "z": 338.53
      },
      {
        "x": -229.74,
        "z": 346.82
      },
      {
        "x": -230.67,
        "z": 355.2
      },
      {
        "x": -232.47,
        "z": 364.5
      },
      {
        "x": -234.6,
        "z": 374.63
      },
      {
        "x": -237.15,
        "z": 383.52
      },
      {
        "x": -241.11,
        "z": 391.64
      },
      {
        "x": -247.47,
        "z": 399.5
      },
      {
        "x": -255.3,
        "z": 405.99
      },
      {
        "x": -263.39,
        "z": 410.16
      },
      {
        "x": -272.27,
        "z": 412.76
      },
      {
        "x": -282.47,
        "z": 414.5
      },
      {
        "x": -293.31,
        "z": 415.62
      },
      {
        "x": -303.01,
        "z": 415.42
      },
      {
        "x": -312.45,
        "z": 413.51
      },
      {
        "x": -322.47,
        "z": 409.5
      },
      {
        "x": -330.86,
        "z": 404.83
      },
      {
        "x": -337.64,
        "z": 399.51
      },
      {
        "x": -343.08,
        "z": 392.93
      },
      {
        "x": -347.47,
        "z": 384.5
      },
      {
        "x": -351.57,
        "z": 368.02
      },
      {
        "x": -351.11,
        "z": 352.72
      },
      {
        "x": -348.84,
        "z": 337.07
      },
      {
        "x": -347.47,
        "z": 319.5
      }
    ]
  },
  {
    "roadSegmentId": "villaggio-to-signature-link",
    "name": "ROAD_VILLAGGIO_TO_SIGNATURE_LINK",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -152.47,
        "z": 279.5
      },
      {
        "x": -148.48,
        "z": 274.18
      },
      {
        "x": -144.97,
        "z": 269.5
      },
      {
        "x": -141.46,
        "z": 264.82
      },
      {
        "x": -137.47,
        "z": 259.5
      },
      {
        "x": -133.48,
        "z": 254.18
      },
      {
        "x": -129.97,
        "z": 249.5
      },
      {
        "x": -126.46,
        "z": 244.82
      },
      {
        "x": -122.47,
        "z": 239.5
      },
      {
        "x": -118.48,
        "z": 234.18
      },
      {
        "x": -114.97,
        "z": 229.5
      },
      {
        "x": -111.46,
        "z": 224.82
      },
      {
        "x": -107.47,
        "z": 219.5
      }
    ]
  },
  {
    "roadSegmentId": "akosombo-township-access",
    "name": "ROAD_AKOSOMBO_TOWNSHIP_ACCESS",
    "widthM": 7.5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 642.53,
        "z": 219.5
      },
      {
        "x": 648.03,
        "z": 204.93
      },
      {
        "x": 653.01,
        "z": 192.16
      },
      {
        "x": 657.75,
        "z": 179.31
      },
      {
        "x": 662.53,
        "z": 164.5
      },
      {
        "x": 671.08,
        "z": 142.05
      },
      {
        "x": 679.68,
        "z": 122.05
      },
      {
        "x": 684.71,
        "z": 102.02
      },
      {
        "x": 682.53,
        "z": 79.5
      },
      {
        "x": 675.93,
        "z": 66.48
      },
      {
        "x": 666.12,
        "z": 57.39
      },
      {
        "x": 654.52,
        "z": 49.35
      },
      {
        "x": 642.53,
        "z": 39.5
      }
    ]
  },
  {
    "roadSegmentId": "vra-dam-service-link",
    "name": "ROAD_VRA_DAM_SERVICE_LINK",
    "widthM": 6.5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 592.53,
        "z": 34.5
      },
      {
        "x": 601.74,
        "z": 25.08
      },
      {
        "x": 609.75,
        "z": 16.71
      },
      {
        "x": 617.91,
        "z": 8.48
      },
      {
        "x": 627.53,
        "z": -0.5
      },
      {
        "x": 640.64,
        "z": -11.37
      },
      {
        "x": 652.7,
        "z": -20.32
      },
      {
        "x": 664.67,
        "z": -29.36
      },
      {
        "x": 677.53,
        "z": -40.5
      },
      {
        "x": 690.17,
        "z": -53.15
      },
      {
        "x": 700.66,
        "z": -64.89
      },
      {
        "x": 710.83,
        "z": -76.94
      },
      {
        "x": 722.53,
        "z": -90.5
      },
      {
        "x": 731.89,
        "z": -101.1
      },
      {
        "x": 740.07,
        "z": -110.46
      },
      {
        "x": 748.23,
        "z": -119.84
      },
      {
        "x": 757.53,
        "z": -130.5
      }
    ]
  },
  {
    "roadSegmentId": "lake-volta-lookout-feeder",
    "name": "ROAD_LAKE_VOLTA_LOOKOUT_FEEDER",
    "widthM": 6,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 757.53,
        "z": -130.5
      },
      {
        "x": 771.09,
        "z": -142.22
      },
      {
        "x": 783.2,
        "z": -152.32
      },
      {
        "x": 794.99,
        "z": -162.76
      },
      {
        "x": 807.53,
        "z": -175.5
      },
      {
        "x": 820.67,
        "z": -190.53
      },
      {
        "x": 831.5,
        "z": -204.37
      },
      {
        "x": 841.6,
        "z": -218.77
      },
      {
        "x": 852.53,
        "z": -235.5
      },
      {
        "x": 861.15,
        "z": -249.75
      },
      {
        "x": 868.1,
        "z": -262.66
      },
      {
        "x": 874.76,
        "z": -275.74
      },
      {
        "x": 882.53,
        "z": -290.5
      }
    ]
  },
  {
    "roadSegmentId": "atimpoku-bridge-west-approach",
    "name": "ROAD_ATIMPOKU_BRIDGE_WEST_APPROACH",
    "widthM": 7,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 932.53,
        "z": -55.5
      },
      {
        "x": 940.78,
        "z": -42.34
      },
      {
        "x": 948.25,
        "z": -30.89
      },
      {
        "x": 955.36,
        "z": -19.24
      },
      {
        "x": 962.53,
        "z": -5.5
      },
      {
        "x": 968.74,
        "z": 8.76
      },
      {
        "x": 973.4,
        "z": 21.64
      },
      {
        "x": 977.62,
        "z": 34.7
      },
      {
        "x": 982.53,
        "z": 49.5
      },
      {
        "x": 988.22,
        "z": 65.35
      },
      {
        "x": 993.28,
        "z": 79.27
      },
      {
        "x": 997.96,
        "z": 93.31
      },
      {
        "x": 1002.53,
        "z": 109.5
      },
      {
        "x": 1005.83,
        "z": 123.99
      },
      {
        "x": 1008.1,
        "z": 136.88
      },
      {
        "x": 1010.08,
        "z": 149.82
      },
      {
        "x": 1012.53,
        "z": 164.5
      }
    ]
  },
  {
    "roadSegmentId": "atimpoku-settlement-loop",
    "name": "ROAD_ATIMPOKU_SETTLEMENT_LOOP",
    "widthM": 5.5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 1062.53,
        "z": 194.5
      },
      {
        "x": 1078.42,
        "z": 190.1
      },
      {
        "x": 1092.33,
        "z": 185.91
      },
      {
        "x": 1106.34,
        "z": 182.26
      },
      {
        "x": 1122.53,
        "z": 179.5
      },
      {
        "x": 1141.22,
        "z": 177.02
      },
      {
        "x": 1157.86,
        "z": 175.38
      },
      {
        "x": 1174.34,
        "z": 175.81
      },
      {
        "x": 1192.53,
        "z": 179.5
      },
      {
        "x": 1210.11,
        "z": 184.65
      },
      {
        "x": 1225.66,
        "z": 190.8
      },
      {
        "x": 1238.39,
        "z": 200.06
      },
      {
        "x": 1247.53,
        "z": 214.5
      },
      {
        "x": 1251.32,
        "z": 230.9
      },
      {
        "x": 1249.68,
        "z": 246.4
      },
      {
        "x": 1243.21,
        "z": 260.96
      },
      {
        "x": 1232.53,
        "z": 274.5
      },
      {
        "x": 1217.25,
        "z": 286.48
      },
      {
        "x": 1200.76,
        "z": 292.78
      },
      {
        "x": 1182.66,
        "z": 294.95
      },
      {
        "x": 1162.53,
        "z": 294.5
      },
      {
        "x": 1145.11,
        "z": 292.37
      },
      {
        "x": 1130.07,
        "z": 287.85
      },
      {
        "x": 1116.26,
        "z": 280.4
      },
      {
        "x": 1102.53,
        "z": 269.5
      },
      {
        "x": 1088.12,
        "z": 252.48
      },
      {
        "x": 1079.18,
        "z": 234.61
      },
      {
        "x": 1071.92,
        "z": 215.43
      },
      {
        "x": 1062.53,
        "z": 194.5
      }
    ]
  },
  {
    "roadSegmentId": "access-dansoman",
    "name": "ROAD_ACCESS_DANSOMAN",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -1197.47,
        "z": 614.5
      },
      {
        "x": -1208.05,
        "z": 617.76
      },
      {
        "x": -1217.29,
        "z": 621.1
      },
      {
        "x": -1226.63,
        "z": 623.64
      },
      {
        "x": -1237.47,
        "z": 624.5
      },
      {
        "x": -1251.13,
        "z": 622.78
      },
      {
        "x": -1262.79,
        "z": 619.02
      },
      {
        "x": -1274.29,
        "z": 614.25
      },
      {
        "x": -1287.47,
        "z": 609.5
      }
    ]
  },
  {
    "roadSegmentId": "access-kaneshie",
    "name": "ROAD_ACCESS_KANESHIE",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -997.47,
        "z": 419.5
      },
      {
        "x": -1004.98,
        "z": 427.21
      },
      {
        "x": -1011.2,
        "z": 434.83
      },
      {
        "x": -1018.07,
        "z": 441.04
      },
      {
        "x": -1027.47,
        "z": 444.5
      },
      {
        "x": -1037.22,
        "z": 443.89
      },
      {
        "x": -1045.36,
        "z": 440
      },
      {
        "x": -1053.31,
        "z": 434.62
      },
      {
        "x": -1062.47,
        "z": 429.5
      }
    ]
  },
  {
    "roadSegmentId": "access-north-kaneshie",
    "name": "ROAD_ACCESS_NORTH_KANESHIE",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -857.47,
        "z": 344.5
      },
      {
        "x": -869.44,
        "z": 345.83
      },
      {
        "x": -879.97,
        "z": 347
      },
      {
        "x": -890.5,
        "z": 348.17
      },
      {
        "x": -902.47,
        "z": 349.5
      },
      {
        "x": -914.44,
        "z": 350.83
      },
      {
        "x": -924.97,
        "z": 352
      },
      {
        "x": -935.5,
        "z": 353.17
      },
      {
        "x": -947.47,
        "z": 354.5
      }
    ]
  },
  {
    "roadSegmentId": "access-achimota",
    "name": "ROAD_ACCESS_ACHIMOTA",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -907.47,
        "z": 184.5
      },
      {
        "x": -920.96,
        "z": 174.07
      },
      {
        "x": -932.97,
        "z": 165.08
      },
      {
        "x": -944.73,
        "z": 155.79
      },
      {
        "x": -957.47,
        "z": 144.5
      },
      {
        "x": -970.09,
        "z": 131.83
      },
      {
        "x": -980.54,
        "z": 120.06
      },
      {
        "x": -990.71,
        "z": 108.01
      },
      {
        "x": -1002.47,
        "z": 94.5
      }
    ]
  },
  {
    "roadSegmentId": "access-university-legon",
    "name": "ROAD_ACCESS_UNIVERSITY_LEGON",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -517.47,
        "z": 54.5
      },
      {
        "x": -524.12,
        "z": 42.53
      },
      {
        "x": -529.97,
        "z": 32
      },
      {
        "x": -535.82,
        "z": 21.47
      },
      {
        "x": -542.47,
        "z": 9.5
      },
      {
        "x": -549.12,
        "z": -2.47
      },
      {
        "x": -554.97,
        "z": -13
      },
      {
        "x": -560.82,
        "z": -23.53
      },
      {
        "x": -567.47,
        "z": -35.5
      }
    ]
  },
  {
    "roadSegmentId": "access-dzorwulu",
    "name": "ROAD_ACCESS_DZORWULU",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -267.47,
        "z": 324.5
      },
      {
        "x": -274.21,
        "z": 309.91
      },
      {
        "x": -280.21,
        "z": 297.11
      },
      {
        "x": -286.09,
        "z": 284.25
      },
      {
        "x": -292.47,
        "z": 269.5
      },
      {
        "x": -299.44,
        "z": 252.33
      },
      {
        "x": -305.25,
        "z": 237.11
      },
      {
        "x": -310.92,
        "z": 221.84
      },
      {
        "x": -317.47,
        "z": 204.5
      }
    ]
  },
  {
    "roadSegmentId": "access-kotoka-airport",
    "name": "ROAD_ACCESS_KOTOKA_AIRPORT",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -87.47,
        "z": 74.5
      },
      {
        "x": -88.67,
        "z": 86.49
      },
      {
        "x": -89.62,
        "z": 97.05
      },
      {
        "x": -90.74,
        "z": 107.58
      },
      {
        "x": -92.47,
        "z": 119.5
      },
      {
        "x": -94.73,
        "z": 131.55
      },
      {
        "x": -97.11,
        "z": 142.07
      },
      {
        "x": -99.68,
        "z": 152.55
      },
      {
        "x": -102.47,
        "z": 164.5
      }
    ]
  },
  {
    "roadSegmentId": "access-marina-mall",
    "name": "ROAD_ACCESS_MARINA_MALL",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -137.47,
        "z": 174.5
      },
      {
        "x": -138.62,
        "z": 170.42
      },
      {
        "x": -139.49,
        "z": 166.77
      },
      {
        "x": -140.59,
        "z": 163.24
      },
      {
        "x": -142.47,
        "z": 159.5
      },
      {
        "x": -144.71,
        "z": 156.51
      },
      {
        "x": -147.09,
        "z": 154.2
      },
      {
        "x": -149.67,
        "z": 152.05
      },
      {
        "x": -152.47,
        "z": 149.5
      }
    ]
  },
  {
    "roadSegmentId": "access-nima",
    "name": "ROAD_ACCESS_NIMA",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -377.47,
        "z": 254.5
      },
      {
        "x": -376.14,
        "z": 259.82
      },
      {
        "x": -374.97,
        "z": 264.5
      },
      {
        "x": -373.8,
        "z": 269.18
      },
      {
        "x": -372.47,
        "z": 274.5
      },
      {
        "x": -371.14,
        "z": 279.82
      },
      {
        "x": -369.97,
        "z": 284.5
      },
      {
        "x": -368.8,
        "z": 289.18
      },
      {
        "x": -367.47,
        "z": 294.5
      }
    ]
  },
  {
    "roadSegmentId": "access-east-legon",
    "name": "ROAD_ACCESS_EAST_LEGON",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 42.53,
        "z": 384.5
      },
      {
        "x": 38.69,
        "z": 369.82
      },
      {
        "x": 35.43,
        "z": 356.88
      },
      {
        "x": 31.97,
        "z": 344
      },
      {
        "x": 27.53,
        "z": 329.5
      },
      {
        "x": 21.42,
        "z": 312.01
      },
      {
        "x": 15.51,
        "z": 296.83
      },
      {
        "x": 9.36,
        "z": 281.73
      },
      {
        "x": 2.53,
        "z": 264.5
      }
    ]
  },
  {
    "roadSegmentId": "access-a-and-c-mall",
    "name": "ROAD_ACCESS_A_AND_C_MALL",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 42.53,
        "z": 384.5
      },
      {
        "x": 49.41,
        "z": 373.98
      },
      {
        "x": 55.63,
        "z": 364.84
      },
      {
        "x": 61.56,
        "z": 355.52
      },
      {
        "x": 67.53,
        "z": 344.5
      },
      {
        "x": 72.17,
        "z": 334.14
      },
      {
        "x": 75.6,
        "z": 324.75
      },
      {
        "x": 78.75,
        "z": 315.24
      },
      {
        "x": 82.53,
        "z": 304.5
      }
    ]
  },
  {
    "roadSegmentId": "access-nubuke",
    "name": "ROAD_ACCESS_NUBUKE",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 42.53,
        "z": 384.5
      },
      {
        "x": 44.9,
        "z": 351.21
      },
      {
        "x": 46.75,
        "z": 321.92
      },
      {
        "x": 48.99,
        "z": 292.67
      },
      {
        "x": 52.53,
        "z": 259.5
      },
      {
        "x": 54.77,
        "z": 243.48
      },
      {
        "x": 57.15,
        "z": 229.45
      },
      {
        "x": 59.73,
        "z": 215.44
      },
      {
        "x": 62.53,
        "z": 199.5
      }
    ]
  },
  {
    "roadSegmentId": "access-osu",
    "name": "ROAD_ACCESS_OSU",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -307.47,
        "z": 624.5
      },
      {
        "x": -303.1,
        "z": 628.24
      },
      {
        "x": -298.96,
        "z": 631.33
      },
      {
        "x": -295.33,
        "z": 634.75
      },
      {
        "x": -292.47,
        "z": 639.5
      },
      {
        "x": -291.52,
        "z": 643.3
      },
      {
        "x": -291.63,
        "z": 646.83
      },
      {
        "x": -292.15,
        "z": 650.45
      },
      {
        "x": -292.47,
        "z": 654.5
      }
    ]
  },
  {
    "roadSegmentId": "access-labadi",
    "name": "ROAD_ACCESS_LABADI",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 82.53,
        "z": 654.5
      },
      {
        "x": 85.83,
        "z": 675.75
      },
      {
        "x": 89.23,
        "z": 694.41
      },
      {
        "x": 91.79,
        "z": 713.12
      },
      {
        "x": 92.53,
        "z": 734.5
      },
      {
        "x": 90.09,
        "z": 766.69
      },
      {
        "x": 85.09,
        "z": 794.74
      },
      {
        "x": 78.81,
        "z": 822.66
      },
      {
        "x": 72.53,
        "z": 854.5
      }
    ]
  },
  {
    "roadSegmentId": "access-tema-community-one",
    "name": "ROAD_ACCESS_TEMA_COMMUNITY_ONE",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 217.53,
        "z": 689.5
      },
      {
        "x": 205.62,
        "z": 697.58
      },
      {
        "x": 195.19,
        "z": 704.75
      },
      {
        "x": 184.68,
        "z": 711.8
      },
      {
        "x": 172.53,
        "z": 719.5
      },
      {
        "x": 152.02,
        "z": 733.16
      },
      {
        "x": 134.07,
        "z": 745.62
      },
      {
        "x": 115.36,
        "z": 756.27
      },
      {
        "x": 92.53,
        "z": 764.5
      },
      {
        "x": 78.19,
        "z": 766.8
      },
      {
        "x": 65.29,
        "z": 766.54
      },
      {
        "x": 52.26,
        "z": 765.27
      },
      {
        "x": 37.53,
        "z": 764.5
      }
    ]
  },
  {
    "roadSegmentId": "access-tema-port",
    "name": "ROAD_ACCESS_TEMA_PORT",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 262.53,
        "z": 729.5
      },
      {
        "x": 255.99,
        "z": 740.22
      },
      {
        "x": 250.33,
        "z": 749.7
      },
      {
        "x": 244.51,
        "z": 759.08
      },
      {
        "x": 237.53,
        "z": 769.5
      },
      {
        "x": 228.61,
        "z": 781.76
      },
      {
        "x": 220.37,
        "z": 792.25
      },
      {
        "x": 211.97,
        "z": 802.62
      },
      {
        "x": 202.53,
        "z": 814.5
      }
    ]
  },
  {
    "roadSegmentId": "access-manhean",
    "name": "ROAD_ACCESS_MANHEAN",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 152.53,
        "z": 644.5
      },
      {
        "x": 148.56,
        "z": 651.17
      },
      {
        "x": 145.1,
        "z": 657.04
      },
      {
        "x": 141.6,
        "z": 662.9
      },
      {
        "x": 137.53,
        "z": 669.5
      },
      {
        "x": 134.11,
        "z": 676.21
      },
      {
        "x": 131.43,
        "z": 682.49
      },
      {
        "x": 128.05,
        "z": 688.03
      },
      {
        "x": 122.53,
        "z": 692.5
      },
      {
        "x": 107.76,
        "z": 697.21
      },
      {
        "x": 93.59,
        "z": 696.68
      },
      {
        "x": 78.89,
        "z": 694.07
      },
      {
        "x": 62.53,
        "z": 692.5
      }
    ]
  },
  {
    "roadSegmentId": "access-tema-industrial",
    "name": "ROAD_ACCESS_TEMA_INDUSTRIAL",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 82.53,
        "z": 364.5
      },
      {
        "x": 97.17,
        "z": 371.14
      },
      {
        "x": 110.04,
        "z": 376.98
      },
      {
        "x": 122.91,
        "z": 382.83
      },
      {
        "x": 137.53,
        "z": 389.5
      },
      {
        "x": 150.84,
        "z": 395.6
      },
      {
        "x": 162.54,
        "z": 400.98
      },
      {
        "x": 174.23,
        "z": 406.37
      },
      {
        "x": 187.53,
        "z": 412.5
      }
    ]
  },
  {
    "roadSegmentId": "access-akosombo-lookout",
    "name": "ROAD_ACCESS_AKOSOMBO_LOOKOUT",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 642.53,
        "z": 219.5
      },
      {
        "x": 644.26,
        "z": 187.43
      },
      {
        "x": 645.06,
        "z": 159.12
      },
      {
        "x": 647.09,
        "z": 130.99
      },
      {
        "x": 652.53,
        "z": 99.5
      },
      {
        "x": 657.48,
        "z": 81.67
      },
      {
        "x": 663.25,
        "z": 66.42
      },
      {
        "x": 669.91,
        "z": 51.45
      },
      {
        "x": 677.53,
        "z": 34.5
      },
      {
        "x": 697.66,
        "z": -9.93
      },
      {
        "x": 716.5,
        "z": -48.47
      },
      {
        "x": 735.86,
        "z": -86.78
      },
      {
        "x": 757.53,
        "z": -130.5
      }
    ]
  },
  {
    "roadSegmentId": "access-atimpoku",
    "name": "ROAD_ACCESS_ATIMPOKU",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 1012.53,
        "z": 164.5
      },
      {
        "x": 1023.53,
        "z": 167.86
      },
      {
        "x": 1033.49,
        "z": 170.31
      },
      {
        "x": 1042.96,
        "z": 173.61
      },
      {
        "x": 1052.53,
        "z": 179.5
      },
      {
        "x": 1055.87,
        "z": 182.87
      },
      {
        "x": 1058.13,
        "z": 186.44
      },
      {
        "x": 1060.1,
        "z": 190.3
      },
      {
        "x": 1062.53,
        "z": 194.5
      }
    ]
  },
  {
    "roadSegmentId": "western-district-cross-link",
    "name": "ROAD_WESTERN_DISTRICT_CROSS_LINK",
    "widthM": 6,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -1287.47,
        "z": 609.5
      },
      {
        "x": -1280.19,
        "z": 585.26
      },
      {
        "x": -1274.35,
        "z": 563.72
      },
      {
        "x": -1267.56,
        "z": 542.57
      },
      {
        "x": -1257.47,
        "z": 519.5
      },
      {
        "x": -1244.69,
        "z": 494.65
      },
      {
        "x": -1232.15,
        "z": 473.33
      },
      {
        "x": -1217.26,
        "z": 453.85
      },
      {
        "x": -1197.47,
        "z": 434.5
      },
      {
        "x": -1183.01,
        "z": 424.26
      },
      {
        "x": -1168.81,
        "z": 417.49
      },
      {
        "x": -1153.93,
        "z": 411.73
      },
      {
        "x": -1137.47,
        "z": 404.5
      }
    ]
  },
  {
    "roadSegmentId": "akosombo-vra-township-link",
    "name": "ROAD_AKOSOMBO_VRA_TOWNSHIP_LINK",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 592.53,
        "z": 34.5
      },
      {
        "x": 599.18,
        "z": 35
      },
      {
        "x": 605.04,
        "z": 35.43
      },
      {
        "x": 610.89,
        "z": 35.89
      },
      {
        "x": 617.53,
        "z": 36.5
      },
      {
        "x": 624.19,
        "z": 37.22
      },
      {
        "x": 630.04,
        "z": 37.93
      },
      {
        "x": 635.88,
        "z": 38.67
      },
      {
        "x": 642.53,
        "z": 39.5
      }
    ]
  },
  {
    "roadSegmentId": "akosombo-scenic-loop-link",
    "name": "ROAD_AKOSOMBO_SCENIC_LOOP_LINK",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 662.53,
        "z": 164.5
      },
      {
        "x": 657.21,
        "z": 160.51
      },
      {
        "x": 652.53,
        "z": 157
      },
      {
        "x": 647.85,
        "z": 153.49
      },
      {
        "x": 642.53,
        "z": 149.5
      },
      {
        "x": 637.21,
        "z": 145.51
      },
      {
        "x": 632.53,
        "z": 142
      },
      {
        "x": 627.85,
        "z": 138.49
      },
      {
        "x": 622.53,
        "z": 134.5
      }
    ]
  },
  {
    "roadSegmentId": "tema-industrial-access-join",
    "name": "ROAD_TEMA_INDUSTRIAL_ACCESS_JOIN",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 62.53,
        "z": 564.5
      },
      {
        "x": 60.53,
        "z": 564.5
      },
      {
        "x": 58.78,
        "z": 564.5
      },
      {
        "x": 57.03,
        "z": 564.5
      },
      {
        "x": 55.03,
        "z": 564.5
      },
      {
        "x": 53.03,
        "z": 564.5
      },
      {
        "x": 51.28,
        "z": 564.5
      },
      {
        "x": 49.53,
        "z": 564.5
      },
      {
        "x": 47.53,
        "z": 564.5
      }
    ]
  },
  {
    "roadSegmentId": "tema-akosombo-join",
    "name": "ROAD_TEMA_AKOSOMBO_JOIN",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 257.53,
        "z": 724.5
      },
      {
        "x": 258.2,
        "z": 723.83
      },
      {
        "x": 258.78,
        "z": 723.25
      },
      {
        "x": 259.36,
        "z": 722.67
      },
      {
        "x": 260.03,
        "z": 722
      },
      {
        "x": 260.7,
        "z": 721.33
      },
      {
        "x": 261.28,
        "z": 720.75
      },
      {
        "x": 261.86,
        "z": 720.17
      },
      {
        "x": 262.53,
        "z": 719.5
      }
    ]
  },
  {
    "roadSegmentId": "kotoka-terminal-access",
    "name": "ROAD_KOTOKA_TERMINAL_ACCESS",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -87.47,
        "z": 74.5
      },
      {
        "x": -100.77,
        "z": 71.81
      },
      {
        "x": -112.45,
        "z": 69.41
      },
      {
        "x": -124.15,
        "z": 67.06
      },
      {
        "x": -137.47,
        "z": 64.5
      },
      {
        "x": -148.1,
        "z": 62.56
      },
      {
        "x": -157.46,
        "z": 60.93
      },
      {
        "x": -166.82,
        "z": 59.34
      },
      {
        "x": -177.47,
        "z": 57.5
      }
    ]
  },
  {
    "roadSegmentId": "accra-mall-access",
    "name": "ROAD_ACCRA_MALL_ACCESS",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -197.47,
        "z": 254.5
      },
      {
        "x": -201.14,
        "z": 245.02
      },
      {
        "x": -204.12,
        "z": 236.54
      },
      {
        "x": -207.52,
        "z": 228.3
      },
      {
        "x": -212.47,
        "z": 219.5
      },
      {
        "x": -215.97,
        "z": 214.85
      },
      {
        "x": -219.53,
        "z": 211.15
      },
      {
        "x": -223.31,
        "z": 207.63
      },
      {
        "x": -227.47,
        "z": 203.5
      }
    ]
  },
  {
    "roadSegmentId": "marina-mall-access",
    "name": "ROAD_MARINA_MALL_ACCESS",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -152.47,
        "z": 149.5
      },
      {
        "x": -155.06,
        "z": 146.75
      },
      {
        "x": -157.27,
        "z": 144.27
      },
      {
        "x": -159.58,
        "z": 141.9
      },
      {
        "x": -162.47,
        "z": 139.5
      },
      {
        "x": -166.24,
        "z": 137.02
      },
      {
        "x": -169.77,
        "z": 135.19
      },
      {
        "x": -173.41,
        "z": 133.51
      },
      {
        "x": -177.47,
        "z": 131.5
      }
    ]
  },
  {
    "roadSegmentId": "a-and-c-mall-access",
    "name": "ROAD_A_AND_C_MALL_ACCESS",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": 82.53,
        "z": 304.5
      },
      {
        "x": 87.71,
        "z": 300.28
      },
      {
        "x": 92.15,
        "z": 296.38
      },
      {
        "x": 96.79,
        "z": 292.79
      },
      {
        "x": 102.53,
        "z": 289.5
      },
      {
        "x": 107.62,
        "z": 287.53
      },
      {
        "x": 112.33,
        "z": 286.43
      },
      {
        "x": 117.13,
        "z": 285.62
      },
      {
        "x": 122.53,
        "z": 284.5
      }
    ]
  },
  {
    "roadSegmentId": "ug-campus-access",
    "name": "ROAD_UG_CAMPUS_ACCESS",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -567.47,
        "z": -35.5
      },
      {
        "x": -575.35,
        "z": -41
      },
      {
        "x": -582.19,
        "z": -45.97
      },
      {
        "x": -589.17,
        "z": -50.71
      },
      {
        "x": -597.47,
        "z": -55.5
      },
      {
        "x": -603.93,
        "z": -58.58
      },
      {
        "x": -609.8,
        "z": -60.87
      },
      {
        "x": -615.75,
        "z": -62.98
      },
      {
        "x": -622.47,
        "z": -65.5
      }
    ]
  },
  {
    "roadSegmentId": "nima-market-access",
    "name": "ROAD_NIMA_MARKET_ACCESS",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -377.47,
        "z": 254.5
      },
      {
        "x": -388.11,
        "z": 257.19
      },
      {
        "x": -397.45,
        "z": 259.58
      },
      {
        "x": -406.81,
        "z": 261.93
      },
      {
        "x": -417.47,
        "z": 264.5
      },
      {
        "x": -429.42,
        "z": 267.26
      },
      {
        "x": -439.95,
        "z": 269.59
      },
      {
        "x": -450.49,
        "z": 271.87
      },
      {
        "x": -462.47,
        "z": 274.5
      }
    ]
  },
  {
    "roadSegmentId": "jamestown-access",
    "name": "ROAD_JAMESTOWN_ACCESS",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -767.47,
        "z": 604.5
      },
      {
        "x": -767.47,
        "z": 632.44
      },
      {
        "x": -767.47,
        "z": 657
      },
      {
        "x": -767.47,
        "z": 681.56
      },
      {
        "x": -767.47,
        "z": 709.5
      },
      {
        "x": -767.47,
        "z": 733.44
      },
      {
        "x": -767.47,
        "z": 754.5
      },
      {
        "x": -767.47,
        "z": 775.56
      },
      {
        "x": -767.47,
        "z": 799.5
      }
    ]
  },
  {
    "roadSegmentId": "black-star-square-access",
    "name": "ROAD_BLACK_STAR_SQUARE_ACCESS",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -537.47,
        "z": 654.5
      },
      {
        "x": -525.46,
        "z": 658.37
      },
      {
        "x": -514.86,
        "z": 661.68
      },
      {
        "x": -504.31,
        "z": 665.15
      },
      {
        "x": -492.47,
        "z": 669.5
      },
      {
        "x": -480.35,
        "z": 674.46
      },
      {
        "x": -469.84,
        "z": 679.18
      },
      {
        "x": -459.39,
        "z": 684.06
      },
      {
        "x": -447.47,
        "z": 689.5
      }
    ]
  },
  {
    "roadSegmentId": "nkrumah-memorial-access",
    "name": "ROAD_NKRUMAH_MEMORIAL_ACCESS",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -667.47,
        "z": 449.5
      },
      {
        "x": -667.47,
        "z": 454.02
      },
      {
        "x": -667.47,
        "z": 458
      },
      {
        "x": -667.47,
        "z": 461.98
      },
      {
        "x": -667.47,
        "z": 466.5
      },
      {
        "x": -667.47,
        "z": 471.29
      },
      {
        "x": -667.47,
        "z": 475.5
      },
      {
        "x": -667.47,
        "z": 479.71
      },
      {
        "x": -667.47,
        "z": 484.5
      }
    ]
  },
  {
    "roadSegmentId": "national-theatre-access",
    "name": "ROAD_NATIONAL_THEATRE_ACCESS",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -522.47,
        "z": 444.5
      },
      {
        "x": -522.47,
        "z": 446.63
      },
      {
        "x": -522.47,
        "z": 448.5
      },
      {
        "x": -522.47,
        "z": 450.37
      },
      {
        "x": -522.47,
        "z": 452.5
      },
      {
        "x": -522.47,
        "z": 454.36
      },
      {
        "x": -522.47,
        "z": 456
      },
      {
        "x": -522.47,
        "z": 457.64
      },
      {
        "x": -522.47,
        "z": 459.5
      }
    ]
  },
  {
    "roadSegmentId": "nkrumah-memorial-spine-join",
    "name": "ROAD_NKRUMAH_MEMORIAL_SPINE_JOIN",
    "widthM": 5,
    "playableInFirstRelease": true,
    "designNote": "Centerline sampled from the Revision 41 Blender road curve; coordinates are converted to the centered PlayCanvas X/Z plane.",
    "points": [
      {
        "x": -667.47,
        "z": 442.5
      },
      {
        "x": -667.47,
        "z": 443.43
      },
      {
        "x": -667.47,
        "z": 444.25
      },
      {
        "x": -667.47,
        "z": 445.07
      },
      {
        "x": -667.47,
        "z": 446
      },
      {
        "x": -667.47,
        "z": 446.93
      },
      {
        "x": -667.47,
        "z": 447.75
      },
      {
        "x": -667.47,
        "z": 448.57
      },
      {
        "x": -667.47,
        "z": 449.5
      }
    ]
  }
];

export function getAccraRevision41RoadPath(roadSegmentId: string): AccraRevision41RoadPath | undefined {
  return ACCRA_REVISION_41_ROAD_PATHS.find((path) => path.roadSegmentId === roadSegmentId);
}

export function isAccraRevision41PointInBounds(point: MapPoint): boolean {
  return Number.isFinite(point.x) && Number.isFinite(point.z) &&
    point.x >= ACCRA_REVISION_41_MAP_EXTENT.minX && point.x <= ACCRA_REVISION_41_MAP_EXTENT.maxX &&
    point.z >= ACCRA_REVISION_41_MAP_EXTENT.minZ && point.z <= ACCRA_REVISION_41_MAP_EXTENT.maxZ;
}
