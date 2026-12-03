// Recorded RoboCasa rollout. Each frame is a post-action rendering.
// At each query, executed is the planned horizon after cross-chunk consistency.
// The final chunk terminates on task success after 3 of its 6 planned actions.
window.KPE_ROLLOUT = {
  "task": "PickPlaceCounterToCabinet",
  "instruction": "Pick the candle from the counter and place it in the cabinet.",
  "episode": 46,
  "seed": 7,
  "success": true,
  "steps": 346,
  "frameCount": 174,
  "fps": 20,
  "stepStride": 2,
  "frameSteps": [
    0,
    2,
    4,
    6,
    8,
    10,
    12,
    14,
    16,
    18,
    20,
    22,
    24,
    26,
    28,
    30,
    32,
    34,
    36,
    38,
    40,
    42,
    44,
    46,
    48,
    50,
    52,
    54,
    56,
    58,
    60,
    62,
    64,
    66,
    68,
    70,
    72,
    74,
    76,
    78,
    80,
    82,
    84,
    86,
    88,
    90,
    92,
    94,
    96,
    98,
    100,
    102,
    104,
    106,
    108,
    110,
    112,
    114,
    116,
    118,
    120,
    122,
    124,
    126,
    128,
    130,
    132,
    134,
    136,
    138,
    140,
    142,
    144,
    146,
    148,
    150,
    152,
    154,
    156,
    158,
    160,
    162,
    164,
    166,
    168,
    170,
    172,
    174,
    176,
    178,
    180,
    182,
    184,
    186,
    188,
    190,
    192,
    194,
    196,
    198,
    200,
    202,
    204,
    206,
    208,
    210,
    212,
    214,
    216,
    218,
    220,
    222,
    224,
    226,
    228,
    230,
    232,
    234,
    236,
    238,
    240,
    242,
    244,
    246,
    248,
    250,
    252,
    254,
    256,
    258,
    260,
    262,
    264,
    266,
    268,
    270,
    272,
    274,
    276,
    278,
    280,
    282,
    284,
    286,
    288,
    290,
    292,
    294,
    296,
    298,
    300,
    302,
    304,
    306,
    308,
    310,
    312,
    314,
    316,
    318,
    320,
    322,
    324,
    326,
    328,
    330,
    332,
    334,
    336,
    338,
    340,
    342,
    344,
    345
  ],
  "decisions": [
    {
      "step": 0,
      "candidate": 21,
      "executed": 21
    },
    {
      "step": 21,
      "candidate": 39,
      "executed": 32
    },
    {
      "step": 53,
      "candidate": 5,
      "executed": 5
    },
    {
      "step": 58,
      "candidate": 36,
      "executed": 35
    },
    {
      "step": 93,
      "candidate": 36,
      "executed": 33
    },
    {
      "step": 126,
      "candidate": 26,
      "executed": 13
    },
    {
      "step": 139,
      "candidate": 11,
      "executed": 9
    },
    {
      "step": 148,
      "candidate": 5,
      "executed": 5
    },
    {
      "step": 153,
      "candidate": 48,
      "executed": 35
    },
    {
      "step": 188,
      "candidate": 8,
      "executed": 6
    },
    {
      "step": 194,
      "candidate": 5,
      "executed": 5
    },
    {
      "step": 199,
      "candidate": 12,
      "executed": 11
    },
    {
      "step": 210,
      "candidate": 16,
      "executed": 14
    },
    {
      "step": 224,
      "candidate": 13,
      "executed": 12
    },
    {
      "step": 236,
      "candidate": 13,
      "executed": 12
    },
    {
      "step": 248,
      "candidate": 15,
      "executed": 14
    },
    {
      "step": 262,
      "candidate": 8,
      "executed": 8
    },
    {
      "step": 270,
      "candidate": 14,
      "executed": 11
    },
    {
      "step": 281,
      "candidate": 30,
      "executed": 22
    },
    {
      "step": 303,
      "candidate": 24,
      "executed": 17
    },
    {
      "step": 320,
      "candidate": 27,
      "executed": 23
    },
    {
      "step": 343,
      "candidate": 6,
      "executed": 6
    }
  ],
  "landmarks": [
    {
      "step": 0,
      "label": "Approach"
    },
    {
      "step": 64,
      "label": "Align"
    },
    {
      "step": 122,
      "label": "Grasp"
    },
    {
      "step": 216,
      "label": "Lift"
    },
    {
      "step": 288,
      "label": "Place"
    },
    {
      "step": 345,
      "label": "Success"
    }
  ]
};
