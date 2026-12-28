"use strict";
/* Leitura da Bíblia Genuss Web — lógica pura (programação, TAGs, copiar para
   ouvir, convite, conquistas). Porte fiel das classes Java do Android
   (BibleSchedule, ProgramTags, ListeningText, SyncLogic) para a versão
   web gerar exatamente os mesmos dias/textos que o aplicativo.
   Só tamanhos de capítulo moram aqui — nenhum texto da Bíblia. */
(function (root) {
const BOOKS = ["Gênesis","Êxodo","Levítico","Números","Deuteronômio","Josué","Juízes","Rute","1 Samuel","2 Samuel","1 Reis","2 Reis","1 Crônicas","2 Crônicas","Esdras","Neemias","Ester","Jó","Salmos","Provérbios","Eclesiastes","Cântico de Salomão","Isaías","Jeremias","Lamentações","Ezequiel","Daniel","Oseias","Joel","Amós","Obadias","Jonas","Miqueias","Naum","Habacuque","Sofonias","Ageu","Zacarias","Malaquias","Mateus","Marcos","Lucas","João","Atos","Romanos","1 Coríntios","2 Coríntios","Gálatas","Efésios","Filipenses","Colossenses","1 Tessalonicenses","2 Tessalonicenses","1 Timóteo","2 Timóteo","Tito","Filemom","Hebreus","Tiago","1 Pedro","2 Pedro","1 João","2 João","3 João","Judas","Apocalipse"];
const ABBR = ["Gên.","Êxo.","Lev.","Núm.","Deut.","Jos.","Juí.","Rute","1 Sam.","2 Sam.","1 Reis","2 Reis","1 Crôn.","2 Crôn.","Esd.","Nee.","Est.","Jó","Sal.","Pro.","Ecl.","Cânt.","Isa.","Jer.","Lam.","Eze.","Dan.","Ose.","Joel","Amós","Oba.","Jon.","Miq.","Naum","Hab.","Sof.","Ageu","Zac.","Mal.","Mat.","Mar.","Luc.","João","Atos","Rom.","1 Cor.","2 Cor.","Gál.","Efé.","Fil.","Col.","1 Tes.","2 Tes.","1 Tim.","2 Tim.","Tito","Filê.","Heb.","Tia.","1 Ped.","2 Ped.","1 João","2 João","3 João","Jud.","Apo."];
const CHAPTERS = [50,40,27,36,34,24,21,4,31,24,22,25,29,36,10,13,10,42,150,31,12,8,66,52,5,48,12,14,3,9,1,4,7,3,3,3,2,14,4,28,16,24,21,28,16,16,13,6,6,4,4,5,3,6,4,3,1,13,5,5,3,5,1,1,1,22];
const CHARS = [3826, 2955, 3371, 3253, 2674, 2874, 2845, 2719, 3247, 2520, 3121, 2577, 2331, 3192, 2246, 2064, 3380, 4333, 5567, 2579, 3679, 2990, 2556, 8975, 3678, 4539, 6106, 2878, 4215, 5589, 7477, 3984, 2499, 4103, 3325, 4387, 4710, 4189, 3090, 2748, 6988, 5205, 5009, 4575, 3707, 3572, 4803, 3462, 4005, 3578, 2432, 3244, 3761, 4228, 3166, 3294, 3370, 4602, 4838, 4627, 1551, 6934, 3159, 4713, 3444, 4897, 2239, 3788, 3427, 2844, 4415, 4207, 4353, 2264, 4252, 4637, 2816, 5810, 6668, 4731, 1995, 5139, 3126, 5362, 4047, 4830, 3550, 4142, 5509, 3902, 2431, 2445, 2479, 5260, 3672, 4398, 5257, 5130, 3364, 3468, 5785, 1230, 8544, 7838, 4653, 5264, 2499, 3648, 4417, 4221, 3051, 4637, 6368, 2738, 7712, 6365, 4712, 5892, 3265, 6265, 6643, 4849, 3793, 10387, 3340, 3554, 4500, 5253, 1925, 3323, 5943, 5424, 6630, 1615, 5388, 3319, 3822, 4538, 5758, 3770, 3307, 2200, 6978, 2872, 4147, 5603, 2459, 6034, 5317, 4831, 2760, 4439, 2095, 6141, 5004, 4126, 7326, 4283, 3234, 4381, 2782, 4617, 3068, 4404, 5199, 2951, 3307, 3327, 3533, 3329, 2968, 3098, 2952, 3340, 4146, 3322, 3505, 2607, 3128, 2973, 9470, 4123, 3144, 4831, 6517, 4222, 1561, 2629, 3800, 2664, 3356, 2565, 4630, 4710, 5618, 4038, 6498, 3653, 2245, 4205, 2350, 4818, 1358, 3579, 3621, 4500, 1600, 4967, 6273, 2614, 5327, 4995, 3419, 4413, 3551, 4066, 6082, 4572, 4888, 8028, 2308, 5821, 2066, 3513, 3376, 2993, 5413, 1796, 4741, 4913, 7164, 3767, 3137, 3698, 2413, 3154, 3756, 5723, 2709, 3600, 2152, 3832, 2620, 2599, 4471, 4161, 2402, 3751, 3563, 7760, 4957, 3303, 8061, 3976, 3688, 6129, 2428, 3769, 3951, 3106, 6826, 4078, 1757, 3897, 1892, 4336, 1787, 3292, 4365, 5761, 2208, 3120, 3513, 4291, 2350, 1904, 3165, 3890, 4715, 5744, 5172, 5463, 3666, 4617, 5402, 7077, 4279, 3794, 4617, 4393, 3995, 7608, 7366, 4156, 3994, 2751, 5228, 7515, 11026, 4131, 4374, 6414, 5100, 5491, 4629, 4753, 5113, 3120, 7142, 3530, 7259, 4271, 7630, 3207, 3814, 4052, 6440, 4876, 5095, 4001, 4857, 6182, 6062, 3379, 3523, 4068, 4419, 5473, 3441, 6539, 5978, 5656, 3207, 3813, 3272, 7256, 3082, 4582, 3589, 4534, 2080, 4247, 3607, 6658, 4267, 2659, 5016, 1922, 4826, 5167, 2009, 1867, 3609, 4524, 3814, 2164, 3281, 1362, 4472, 3259, 3619, 3013, 2842, 4125, 4205, 4332, 5002, 2572, 3243, 2265, 2889, 2494, 7170, 3937, 2855, 4649, 2879, 2657, 2419, 3577, 2486, 2652, 2387, 2315, 5289, 2017, 5854, 3165, 2279, 3736, 4876, 4677, 3965, 1212, 4477, 5951, 4740, 4258, 5805, 4070, 5884, 4996, 3852, 1986, 4234, 2956, 4200, 2986, 4088, 4060, 4605, 3481, 4869, 2004, 3643, 5232, 3591, 3461, 2967, 5271, 3602, 7192, 3746, 3994, 5602, 5412, 3705, 4229, 2741, 2547, 2249, 2298, 1747, 3262, 5004, 535, 3083, 1895, 2221, 1794, 2241, 2692, 1975, 1878, 2917, 1927, 1766, 2117, 2144, 2004, 2887, 1955, 1377, 1627, 2406, 2413, 2792, 2365, 1470, 2445, 458, 1141, 1926, 2294, 2053, 2610, 3771, 2125, 2668, 3277, 1339, 2750, 2199, 3258, 2448, 1820, 2721, 2273, 619, 968, 666, 812, 1257, 858, 1466, 793, 1956, 1850, 663, 810, 577, 725, 508, 993, 1523, 4556, 1441, 840, 1104, 2805, 565, 905, 2086, 962, 1587, 1081, 909, 1098, 2501, 1195, 1690, 1903, 2845, 1060, 3553, 1782, 1561, 2079, 1240, 1370, 600, 2369, 1884, 1052, 739, 1206, 1853, 2057, 1789, 874, 726, 580, 2198, 1214, 1191, 1102, 1843, 1089, 716, 1199, 965, 925, 1313, 1715, 543, 3697, 3417, 540, 2394, 1869, 2241, 2140, 855, 1003, 1803, 6484, 1415, 1654, 1417, 609, 1451, 1213, 1070, 1530, 556, 1584, 4423, 1582, 1343, 1282, 569, 1801, 1013, 1243, 1036, 845, 908, 429, 825, 2355, 1835, 2929, 3469, 4132, 3493, 1153, 2687, 739, 1129, 1139, 588, 554, 1273, 1264, 158, 2089, 13668, 433, 530, 667, 425, 537, 528, 604, 613, 484, 621, 611, 340, 1429, 318, 203, 1554, 1848, 889, 839, 2221, 1215, 1100, 761, 1225, 1548, 1896, 872, 1492, 1056, 744, 444, 2982, 1762, 2821, 2163, 1923, 2928, 2071, 3078, 1473, 2725, 2798, 2433, 2048, 3008, 2715, 2843, 2601, 2075, 2513, 2558, 2519, 2426, 2880, 2908, 2523, 2412, 2507, 2745, 2332, 3124, 2682, 1965, 3772, 2495, 2038, 2931, 1555, 3208, 2497, 2824, 2111, 1364, 1912, 1789, 1799, 1405, 2070, 2164, 1502, 1474, 1943, 4087, 2848, 2847, 940, 4456, 1833, 3271, 2811, 3038, 4474, 2296, 668, 2801, 4306, 1224, 2129, 2098, 1316, 3527, 948, 2204, 3329, 2478, 2869, 1866, 2684, 1977, 4240, 3711, 5235, 1667, 2366, 3186, 2572, 1414, 3507, 5612, 2883, 1324, 4046, 4086, 3407, 3602, 4810, 3912, 1752, 2417, 3149, 4280, 1871, 3720, 2211, 2134, 2598, 2013, 1788, 3020, 2597, 3106, 3298, 2024, 1919, 2926, 1659, 4096, 4351, 2542, 5845, 4155, 4693, 4620, 4473, 5028, 3482, 4032, 3416, 3786, 2779, 3765, 3668, 3629, 3456, 4313, 3288, 2717, 3000, 2362, 4394, 6055, 1740, 5521, 3816, 3763, 2520, 5005, 3378, 6215, 6772, 4123, 3915, 3285, 5179, 3072, 4567, 2703, 3397, 3151, 3369, 2173, 6110, 729, 4236, 1051, 6021, 6291, 7702, 9519, 4982, 4430, 4502, 4657, 3274, 1702, 4053, 1329, 3806, 2498, 3090, 2503, 3895, 3038, 2017, 3121, 3483, 4049, 3847, 4055, 983, 9667, 3909, 5031, 1806, 8245, 4773, 4361, 7296, 3668, 2515, 3426, 4492, 3952, 3372, 3502, 3286, 5270, 5502, 4686, 2110, 6074, 4155, 3909, 4373, 7615, 4120, 2991, 4393, 5216, 4427, 4245, 3698, 4868, 3119, 7689, 5390, 6691, 5053, 4661, 4727, 4493, 5043, 3032, 7769, 1995, 1651, 3264, 745, 2643, 1916, 1341, 2179, 1694, 2503, 2359, 1572, 1507, 2038, 1217, 2644, 4737, 2851, 2352, 2201, 2085, 2290, 3466, 1967, 2365, 2044, 2438, 3384, 2505, 1091, 1331, 1619, 2267, 2106, 1785, 2278, 2073, 2272, 2836, 2091, 1909, 2831, 2356, 3057, 2552, 2588, 2515, 3160, 2247, 3334, 3116, 1490, 1506, 1688, 1576, 1910, 1859, 3336, 2518, 1936, 2547, 2254, 1491, 3526, 2550, 2837, 3088, 989, 2785, 3069, 2071, 2753, 5560, 4365, 3197, 3894, 4459, 4641, 3536, 5764, 7012, 3705, 4130, 3473, 3182, 4175, 3454, 3763, 5762, 4370, 4338, 5260, 5047, 8684, 7232, 2285, 4730, 3701, 3655, 4630, 4828, 6551, 4152, 4256, 5755, 6061, 3676, 5252, 4161, 8444, 4952, 919, 8121, 5675, 4310, 5068, 5063, 6122, 6253, 7331, 7557, 5311, 6637, 7259, 4477, 4221, 3588, 4186, 3854, 4890, 5223, 4994, 4245, 7533, 5860, 5488, 5304, 2717, 3962, 5768, 4937, 7421, 5503, 5519, 4464, 4002, 5758, 5614, 4320, 3469, 3029, 3884, 3021, 5089, 5636, 3861, 3561, 3527, 5500, 3237, 4689, 5429, 1940, 7363, 4734, 5302, 5686, 3558, 3306, 6687, 3485, 5279, 5036, 5100, 3676, 5643, 4709, 5749, 3889, 4834, 3466, 3904, 4246, 5751, 4248, 4176, 3354, 3291, 3354, 3244, 3112, 3204, 5250, 4022, 2473, 4676, 2558, 2123, 2763, 4287, 3088, 3695, 2154, 2575, 2809, 1777, 2596, 5264, 1727, 3678, 3636, 3858, 3483, 1552, 4922, 6662, 2504, 3561, 2157, 2200, 2464, 2760, 2213, 2653, 3408, 2229, 2578, 4254, 3345, 1885, 2669, 3318, 3851, 3449, 2825, 2162, 3005, 2891, 2627, 3618, 3203, 2762, 3874, 3598, 2951, 2949, 4046, 3243, 2877, 2206, 1441, 2981, 1756, 2325, 2555, 1768, 2368, 2101, 2698, 1575, 1918, 2005, 3060, 3009, 2332, 3145, 2016, 2388, 2237, 1731, 2076, 2639, 1811, 2570, 2212, 2288, 1839, 2469, 3534, 2053, 4138, 4433, 5456, 4136, 3059, 3016, 2978, 2145, 2023, 2599, 3592, 3386, 3033, 2667, 1922, 2930, 3517, 2919, 1263, 3822, 2990, 2765, 2491, 1661, 1739, 4059, 2912, 4218, 3190, 1809, 2039, 2482, 2290, 1879, 2879, 1563, 2863, 2511, 2513, 3069, 1245, 2839, 2666, 3992, 3314, 2206, 3628, 2798];
const VERSES = [31, 25, 24, 26, 32, 22, 24, 22, 29, 32, 32, 20, 18, 24, 21, 16, 27, 33, 38, 18, 34, 24, 20, 67, 34, 35, 46, 22, 35, 43, 55, 32, 20, 31, 29, 43, 36, 30, 23, 23, 57, 38, 34, 34, 28, 34, 31, 22, 33, 26, 22, 25, 22, 31, 23, 30, 25, 32, 35, 29, 10, 51, 22, 31, 27, 36, 16, 27, 25, 26, 36, 31, 33, 18, 40, 37, 21, 43, 46, 38, 18, 35, 23, 35, 35, 38, 29, 31, 43, 38, 17, 16, 17, 35, 19, 30, 38, 36, 24, 20, 47, 8, 59, 57, 33, 34, 16, 30, 37, 27, 24, 33, 44, 23, 55, 46, 34, 54, 34, 51, 49, 31, 27, 89, 26, 23, 36, 35, 16, 33, 45, 41, 50, 13, 32, 22, 29, 35, 41, 30, 25, 18, 65, 23, 31, 40, 16, 54, 42, 56, 29, 34, 13, 46, 37, 29, 49, 33, 25, 26, 20, 29, 22, 32, 32, 18, 29, 23, 22, 20, 22, 21, 20, 23, 30, 25, 22, 19, 19, 26, 68, 29, 20, 30, 52, 29, 12, 18, 24, 17, 24, 15, 27, 26, 35, 27, 43, 23, 24, 33, 15, 63, 10, 18, 28, 51, 9, 45, 34, 16, 33, 36, 23, 31, 24, 31, 40, 25, 35, 57, 18, 40, 15, 25, 20, 20, 31, 13, 31, 30, 48, 25, 22, 23, 18, 22, 28, 36, 21, 22, 12, 21, 17, 22, 27, 27, 15, 25, 23, 52, 35, 23, 58, 30, 24, 42, 15, 23, 29, 22, 44, 25, 12, 25, 11, 31, 13, 27, 32, 39, 12, 25, 23, 29, 18, 13, 19, 27, 31, 39, 33, 37, 23, 29, 33, 43, 26, 22, 51, 39, 25, 53, 46, 28, 34, 18, 38, 51, 66, 28, 29, 43, 33, 34, 31, 34, 34, 24, 46, 21, 43, 29, 53, 18, 25, 27, 44, 27, 33, 20, 29, 37, 36, 21, 21, 25, 29, 38, 20, 41, 37, 37, 21, 26, 20, 37, 20, 30, 54, 55, 24, 43, 26, 81, 40, 40, 44, 14, 47, 40, 14, 17, 29, 43, 27, 17, 19, 8, 30, 19, 32, 31, 31, 32, 34, 21, 30, 17, 18, 17, 22, 14, 42, 22, 18, 31, 19, 23, 16, 22, 15, 19, 14, 19, 34, 11, 37, 20, 12, 21, 27, 28, 23, 9, 27, 36, 27, 21, 33, 25, 33, 27, 23, 11, 70, 13, 24, 17, 22, 28, 36, 15, 44, 11, 20, 32, 23, 19, 19, 73, 18, 38, 39, 36, 47, 31, 22, 23, 15, 17, 14, 14, 10, 17, 32, 3, 22, 13, 26, 21, 27, 30, 21, 22, 35, 22, 20, 25, 28, 22, 35, 22, 16, 21, 29, 29, 34, 30, 17, 25, 6, 14, 23, 28, 25, 31, 40, 22, 33, 37, 16, 33, 24, 41, 30, 24, 34, 17, 6, 12, 8, 8, 12, 10, 17, 9, 20, 18, 7, 8, 6, 7, 5, 11, 15, 50, 14, 9, 13, 31, 6, 10, 22, 12, 14, 9, 11, 12, 24, 11, 22, 22, 28, 12, 40, 22, 13, 17, 13, 11, 5, 26, 17, 11, 9, 14, 20, 23, 19, 9, 6, 7, 23, 13, 11, 11, 17, 12, 8, 12, 11, 10, 13, 20, 7, 35, 36, 5, 24, 20, 28, 23, 10, 12, 20, 72, 13, 19, 16, 8, 18, 12, 13, 17, 7, 18, 52, 17, 16, 15, 5, 23, 11, 13, 12, 9, 9, 5, 8, 28, 22, 35, 45, 48, 43, 13, 31, 7, 10, 10, 9, 8, 18, 19, 2, 29, 176, 7, 8, 9, 4, 8, 5, 6, 5, 6, 8, 8, 3, 18, 3, 3, 21, 26, 9, 8, 24, 13, 10, 7, 12, 15, 21, 10, 20, 14, 9, 6, 33, 22, 35, 27, 23, 35, 27, 36, 18, 32, 31, 28, 25, 35, 33, 33, 28, 24, 29, 30, 31, 29, 35, 34, 28, 28, 27, 28, 27, 33, 31, 18, 26, 22, 16, 20, 12, 29, 17, 18, 20, 10, 14, 17, 17, 11, 16, 16, 13, 13, 14, 31, 22, 26, 6, 30, 13, 25, 22, 21, 34, 16, 6, 22, 32, 9, 14, 14, 7, 25, 6, 17, 25, 18, 23, 12, 21, 13, 29, 24, 33, 9, 20, 24, 17, 10, 22, 38, 22, 8, 31, 29, 25, 28, 28, 25, 13, 15, 22, 26, 11, 23, 15, 12, 17, 13, 12, 21, 14, 21, 22, 11, 12, 19, 12, 25, 24, 19, 37, 25, 31, 31, 30, 34, 22, 26, 25, 23, 17, 27, 22, 21, 21, 27, 23, 15, 18, 14, 30, 40, 10, 38, 24, 22, 17, 32, 24, 40, 44, 26, 22, 19, 32, 21, 28, 18, 16, 18, 22, 13, 30, 5, 28, 7, 47, 39, 46, 64, 34, 22, 22, 66, 22, 22, 28, 10, 27, 17, 17, 14, 27, 18, 11, 22, 25, 28, 23, 23, 8, 63, 24, 32, 14, 49, 32, 31, 49, 27, 17, 21, 36, 26, 21, 26, 18, 32, 33, 31, 15, 38, 28, 23, 29, 49, 26, 20, 27, 31, 25, 24, 23, 35, 21, 49, 30, 37, 31, 28, 28, 27, 27, 21, 45, 13, 11, 23, 5, 19, 15, 11, 16, 14, 17, 15, 12, 14, 16, 9, 20, 32, 21, 15, 16, 15, 13, 27, 14, 17, 14, 15, 21, 17, 10, 10, 11, 16, 13, 12, 13, 15, 16, 20, 15, 13, 19, 17, 20, 19, 18, 15, 20, 15, 23, 21, 13, 10, 14, 11, 15, 14, 23, 17, 12, 17, 14, 9, 21, 14, 17, 18, 6, 25, 23, 17, 25, 48, 34, 29, 34, 38, 42, 30, 50, 58, 36, 39, 28, 27, 35, 30, 34, 46, 46, 39, 51, 46, 75, 66, 20, 45, 28, 35, 41, 43, 56, 37, 38, 50, 52, 33, 44, 37, 72, 47, 8, 80, 52, 38, 44, 39, 49, 50, 56, 62, 42, 54, 59, 35, 35, 32, 31, 37, 43, 48, 47, 38, 71, 56, 53, 51, 25, 36, 54, 47, 71, 52, 59, 41, 42, 57, 50, 38, 31, 27, 33, 26, 40, 42, 31, 25, 26, 47, 26, 37, 42, 15, 60, 40, 43, 48, 30, 25, 52, 28, 41, 40, 34, 28, 41, 38, 40, 30, 35, 27, 27, 32, 44, 31, 32, 29, 31, 25, 21, 23, 25, 39, 33, 21, 36, 21, 14, 23, 33, 27, 31, 16, 23, 21, 13, 20, 40, 13, 27, 33, 34, 31, 13, 40, 58, 24, 24, 17, 18, 18, 21, 18, 16, 24, 15, 18, 33, 21, 14, 24, 21, 29, 31, 26, 18, 23, 22, 21, 32, 33, 24, 30, 30, 21, 23, 29, 23, 25, 18, 10, 20, 13, 18, 28, 12, 17, 18, 20, 15, 16, 16, 25, 21, 18, 26, 17, 22, 16, 15, 15, 25, 14, 18, 19, 16, 14, 20, 28, 13, 28, 39, 40, 29, 25, 27, 26, 18, 17, 20, 25, 25, 22, 19, 14, 21, 22, 18, 10, 29, 24, 21, 21, 13, 14, 25, 20, 29, 22, 11, 14, 17, 17, 13, 21, 11, 19, 17, 18, 20, 8, 21, 18, 24, 21, 15, 27, 21];
const TOTAL_CHAPTERS = 1189;
const CUM = [0];
for (let i = 0; i < TOTAL_CHAPTERS; i++) CUM.push(CUM[i] + CHARS[i]);
const TOTAL_CHARS = CUM[TOTAL_CHAPTERS];
const CHARS_PER_MINUTE = 750;

/* ---------- datas (yyyy-mm-dd, sem fuso) ---------- */
const DAY = 86400000;
function parseDate(s) { const p = String(s).split("-").map(Number); return Date.UTC(p[0], p[1] - 1, p[2]); }
function fmtDate(ms) { const d = new Date(ms); return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0"); }
function addDays(s, n) { return fmtDate(parseDate(s) + n * DAY); }
function diffDays(a, b) { return Math.round((parseDate(b) - parseDate(a)) / DAY); }
function todayLocal() { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }

/* ---------- capítulos ---------- */
function globalChapter(book, chapter1) {
  let g = 0; for (let i = 0; i < book; i++) g += CHAPTERS[i];
  return g + Math.max(1, Math.min(CHAPTERS[book], chapter1)) - 1;
}
function bookIndexOf(global) {
  let rest = Math.max(0, Math.min(TOTAL_CHAPTERS - 1, global));
  for (let i = 0; i < 66; i++) { if (rest < CHAPTERS[i]) return i; rest -= CHAPTERS[i]; }
  return 65;
}
function chapterOf(global) {
  let rest = global;
  for (let i = 0; i < 66; i++) { if (rest < CHAPTERS[i]) return rest + 1; rest -= CHAPTERS[i]; }
  return CHAPTERS[65];
}
const bookOf = g => BOOKS[bookIndexOf(g)];
const chapterName = g => bookOf(g) + " " + chapterOf(g);
function chapterAtOffset(offset) {
  if (offset <= 0) return 0;
  if (offset >= TOTAL_CHARS) return TOTAL_CHAPTERS - 1;
  let lo = 0, hi = TOTAL_CHAPTERS - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (CUM[mid] <= offset) lo = mid; else hi = mid - 1; }
  return lo;
}
function verseAtOffset(chapter, offset) {
  const verses = VERSES[chapter];
  const frac = (offset - CUM[chapter]) / CHARS[chapter];
  return Math.max(1, Math.min(verses, Math.floor(frac * verses + 1e-6) + 1));
}

/* ---------- segmentos de ritmo (mesmo formato do Android) ---------- */
function segLengthDays(seg) {
  if (seg.logic === 3) return seg.days;
  if (seg.legacy) {
    const remaining = TOTAL_CHAPTERS - seg.startChapter;
    return remaining <= 0 ? 0 : Math.max(1, Math.ceil(remaining / seg.pace - 1e-9));
  }
  const remaining = TOTAL_CHARS - seg.startOffset;
  if (remaining <= 0) return 0;
  let days = Math.max(1, Math.ceil(remaining / seg.pace - 1e-9));
  while (days > 1 && boundary(seg, days - 1) >= TOTAL_CHARS) days--;
  while (boundary(seg, days) < TOTAL_CHARS) days++;
  return days;
}
const segEndDate = seg => addDays(seg.startDate, Math.max(0, segLengthDays(seg) - 1));
const segCharsPerDay = seg => seg.legacy ? seg.pace * (TOTAL_CHARS / TOTAL_CHAPTERS) : seg.pace;
function serializeSegments(segs) {
  return segs.map(s => {
    if (s.legacy) return s.startDate + "|" + s.startChapter + "|" + s.pace.toFixed(6);
    const base = "2|" + s.startDate + "|" + s.startOffset + "|" + s.pace.toFixed(4);
    /* Campos extras da lógica do Renato que a versão antiga ignora. */
    return s.logic === 3 ? base + "|3|" + s.days + "|" + s.endOffset : base;
  }).join("\n");
}
function parseSegments(raw) {
  if (!raw || !String(raw).trim()) return null;
  const list = [];
  try {
    for (const line of String(raw).split("\n")) {
      if (!line.trim()) continue;
      const p = line.split("|").map(x => x.trim());
      if (p[0] === "2") {
        const offset = Number(p[2]), pace = Number(p[3]);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(p[1]) || !(offset >= 0 && offset < TOTAL_CHARS) || !(pace > 0)) return null;
        if (p[4] === "3") {
          const days = p.length >= 6 ? Number(p[5])
            : Math.max(1, Math.round((TOTAL_CHARS - offset) / pace));
          const endOffset = p.length >= 7 ? Number(p[6]) : TOTAL_CHARS;
          if (!(days > 0) || !(endOffset > offset && endOffset <= TOTAL_CHARS)) return null;
          list.push({ startDate: p[1], legacy: false, startChapter: -1,
            startOffset: offset, pace, logic: 3, days, endOffset });
        } else {
          list.push({ startDate: p[1], legacy: false, startChapter: -1,
            startOffset: offset, pace, logic: 2, days: 0, endOffset: TOTAL_CHARS });
        }
      } else {
        const chapter = Number(p[1]), pace = Number(p[2]);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(p[0]) || !(chapter >= 0 && chapter < TOTAL_CHAPTERS) || !(pace > 0)) return null;
        list.push({ startDate: p[0], legacy: true, startChapter: chapter, startOffset: CUM[chapter], pace, logic: 1, days: 0, endOffset: TOTAL_CHARS });
      }
    }
  } catch (e) { return null; }
  if (!list.length) return null;
  list.sort((a, b) => a.startDate < b.startDate ? -1 : 1);
  const clean = [];
  for (const s of list) {
    if (clean.length && clean[clean.length - 1].startDate === s.startDate) clean[clean.length - 1] = s;
    else clean.push(s);
  }
  return clean;
}
const calibratedDays = years => Math.max(1, Math.min(5, years)) * 365;
const calibratedCharsPerDay = years => TOTAL_CHARS / calibratedDays(years);
/* Segmento novo na lógica do Renato (v2.64): capítulo fechado é
   prioridade, capítulo longo divide no meio só quando equilibra. */
function balancedSegment(startDate, startOffset, charsPerDay) {
  const pace = Math.round(charsPerDay * 10000) / 10000;
  const days = Math.max(1, Math.round((TOTAL_CHARS - startOffset) / pace));
  return { startDate, legacy: false, startChapter: -1, startOffset, pace,
    logic: 3, days, endOffset: TOTAL_CHARS };
}
function balancedExactSegment(startDate, startOffset, endOffset, days) {
  const exactDays = Math.max(1, days);
  const pace = Math.round((endOffset - startOffset) / exactDays * 10000) / 10000;
  return { startDate, legacy: false, startChapter: -1, startOffset, pace,
    logic: 3, days: exactDays, endOffset };
}
function initialFrom(start, startChapter, years) {
  return [balancedSegment(start,
    CUM[Math.max(0, Math.min(TOTAL_CHAPTERS - 1, startChapter))],
    calibratedCharsPerDay(years))];
}
const startDateOf = segs => segs[0].startDate;
const endDateOf = segs => segEndDate(segs[segs.length - 1]);
const totalDaysOf = segs => diffDays(startDateOf(segs), endDateOf(segs)) + 1;
function segmentFor(segs, date) {
  let cur = segs[0];
  for (const s of segs) { if (s.startDate <= date) cur = s; else break; }
  return cur;
}
const paceFor = (segs, date) => segCharsPerDay(segmentFor(segs, date));
const startOffsetOf = segs => segs[0].legacy ? CUM[segs[0].startChapter] : segs[0].startOffset;

const SPLIT_PENALTY = 0.05;
const boundaryCache = new Map();
function boundary(seg, dayOffset) {
  if (dayOffset <= 0) return seg.startOffset;
  if (seg.logic === 3) {
    const bounds = balancedBoundaries(seg);
    return dayOffset >= bounds.length - 1 ? seg.endOffset : bounds[dayOffset];
  }
  return oldBoundary(seg, dayOffset);
}
/* Fronteiras da lógica do Renato para o segmento inteiro, igual ao
   Android: fins de capítulo e, só em capítulo mais longo que o alvo
   do dia, o meio dele em partes parecidas; custo é o desvio do alvo
   ao quadrado mais penalidade por cortar capítulo. Dias e fim
   exatos, então a data de término não muda. */
function balancedBoundaries(seg) {
  const key = seg.startOffset + "|" + seg.endOffset + "|" + seg.days;
  const cached = boundaryCache.get(key);
  if (cached) return cached;
  let bounds = computeBalancedBoundaries(seg, 3.0);
  if (!bounds) bounds = computeBalancedBoundaries(seg, 12.0);
  if (!bounds) bounds = computeBalancedBoundaries(seg, 1e9);
  if (boundaryCache.size > 64) boundaryCache.clear();
  boundaryCache.set(key, bounds);
  return bounds;
}
function computeBalancedBoundaries(seg, windowFactor) {
  const start = seg.startOffset, end = seg.endOffset, days = seg.days;
  const target = (end - start) / days;
  const points = [start];
  const firstChapter = chapterAtOffset(Math.min(start, TOTAL_CHARS - 1));
  for (let c = firstChapter; c < TOTAL_CHAPTERS && CUM[c] < end; c++) {
    const chapterStart = CUM[c];
    const chapterEnd = Math.min(CUM[c + 1], end);
    const pieceStart = Math.max(chapterStart, start);
    const length = chapterEnd - pieceStart;
    if (length > target) {
      const parts = length > 1.5 * target ? Math.ceil(length / target) : 2;
      for (let i = 1; i < parts; i++) {
        const frac = (pieceStart - chapterStart) / CHARS[c]
          + (length / CHARS[c]) * i / parts;
        let verse = Math.round(frac * VERSES[c]);
        verse = Math.max(1, Math.min(VERSES[c] - 1, verse));
        const point = chapterStart + Math.ceil(verse * CHARS[c] / VERSES[c]);
        if (point > start && point < end) points.push(point);
      }
    }
    if (chapterEnd > start && chapterEnd <= end) points.push(chapterEnd);
  }
  points.sort((a, b) => a - b);
  const pts = [];
  for (const point of points) {
    if (!pts.length || pts[pts.length - 1] !== point) pts.push(point);
  }
  if (pts[pts.length - 1] !== end) pts.push(end);
  const count = pts.length;
  const split = pts.map(pt => pt !== start && pt !== end
    && CUM[chapterAtOffset(pt)] !== pt);
  if (count - 1 < days) return null;
  let prevCost = new Array(count).fill(Infinity);
  prevCost[0] = 0;
  let prevLo = 0, prevHi = 0;
  const parents = [];
  for (let day = 1; day <= days; day++) {
    const cost = new Array(count).fill(Infinity);
    const parent = new Array(count).fill(-1);
    let lo, hi;
    if (day === days) {
      lo = hi = count - 1;
    } else {
      const ideal = start + day * target;
      lo = Math.max(1, lowerBound(pts, ideal - windowFactor * target));
      hi = Math.min(count - 2, upperBound(pts, ideal + windowFactor * target));
    }
    for (let j = lo; j <= hi; j++) {
      let best = Infinity, bestFrom = -1;
      for (let i = prevLo; i <= prevHi; i++) {
        if (!isFinite(prevCost[i]) || pts[i] >= pts[j]) continue;
        const dayChars = pts[j] - pts[i];
        if (day < days && (dayChars < 0.2 * target || dayChars > 2.4 * target)) continue;
        const deviation = (dayChars - target) / target;
        const total = prevCost[i] + deviation * deviation
          + (split[j] && day < days ? SPLIT_PENALTY : 0);
        if (total < best) { best = total; bestFrom = i; }
      }
      cost[j] = best;
      parent[j] = bestFrom;
    }
    parents.push(parent);
    prevCost = cost;
    prevLo = lo; prevHi = hi;
    let any = false;
    for (let j = lo; j <= hi; j++) if (isFinite(cost[j])) any = true;
    if (!any) return null;
  }
  const bounds = new Array(days + 1);
  let index = count - 1;
  bounds[days] = end;
  for (let day = days; day >= 1; day--) {
    index = parents[day - 1][index];
    if (index < 0) return null;
    bounds[day - 1] = pts[index];
  }
  return bounds;
}
function lowerBound(pts, value) {
  let lo = 0, hi = pts.length - 1, answer = pts.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (pts[mid] >= value) { answer = mid; hi = mid - 1; } else lo = mid + 1;
  }
  return answer;
}
function upperBound(pts, value) {
  let lo = 0, hi = pts.length - 1, answer = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (pts[mid] <= value) { answer = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return answer;
}
function oldBoundary(seg, dayOffset) {
  if (dayOffset <= 0) return seg.startOffset;
  const ideal = seg.startOffset + Math.round(dayOffset * seg.pace);
  if (ideal >= TOTAL_CHARS) return TOTAL_CHARS;
  const chapter = chapterAtOffset(ideal);
  const chapterStart = CUM[chapter], chapterEnd = CUM[chapter + 1];
  if (CHARS[chapter] > 1.15 * seg.pace) {
    if (Math.abs(chapterStart - ideal) <= 0.48 * seg.pace && chapterStart > seg.startOffset) return chapterStart;
    if (Math.abs(chapterEnd - ideal) <= 0.48 * seg.pace) return chapterEnd;
  }
  if (chapter + 1 < TOTAL_CHAPTERS && CHARS[chapter + 1] > 1.15 * seg.pace
      && Math.abs(chapterEnd - ideal) <= 0.48 * seg.pace) return chapterEnd;
  const nearest = Math.abs(chapterStart - ideal) <= Math.abs(chapterEnd - ideal) ? chapterStart : chapterEnd;
  const tolerance = Math.min(0.48 * seg.pace, Math.max(0.25 * seg.pace, 2500));
  if (Math.abs(nearest - ideal) <= tolerance && nearest > seg.startOffset) return nearest;
  const verses = VERSES[chapter];
  const verseSize = CHARS[chapter] / verses;
  let k = Math.round((ideal - chapterStart) / verseSize);
  k = Math.max(1, Math.min(verses - 1, k));
  return chapterStart + Math.ceil(k * verseSize);
}
function rangeFor(segs, date) {
  if (date < startDateOf(segs) || date > endDateOf(segs)) return null;
  const seg = segmentFor(segs, date);
  if (seg.legacy) {
    const off = diffDays(seg.startDate, date);
    let from = seg.startChapter + Math.round(off * seg.pace);
    let to = seg.startChapter + Math.round((off + 1) * seg.pace) - 1;
    if (from >= TOTAL_CHAPTERS) return null;
    if (to < from) to = from;
    if (to >= TOTAL_CHAPTERS) to = TOTAL_CHAPTERS - 1;
    return [from, to];
  }
  const span = spanFor(segs, date);
  return span ? [chapterAtOffset(span[0]), chapterAtOffset(span[1] - 1)] : null;
}
function spanFor(segs, date) {
  if (date < startDateOf(segs) || date > endDateOf(segs)) return null;
  const seg = segmentFor(segs, date);
  if (seg.legacy) {
    const r = rangeFor(segs, date);
    return r ? [CUM[r[0]], CUM[r[1] + 1]] : null;
  }
  const off = diffDays(seg.startDate, date);
  const from = boundary(seg, off);
  let to = boundary(seg, off + 1);
  if (from >= TOTAL_CHARS) return null;
  if (to <= from) to = Math.min(TOTAL_CHARS, from + 1);
  return [from, to];
}
function verseRangeFor(segs, date) {
  if (date < startDateOf(segs) || date > endDateOf(segs)) return null;
  const seg = segmentFor(segs, date);
  if (seg.legacy) {
    const r = rangeFor(segs, date);
    return r ? [r[0], 1, r[1], VERSES[r[1]]] : null;
  }
  const span = spanFor(segs, date);
  if (!span) return null;
  const fromCh = chapterAtOffset(span[0]), toCh = chapterAtOffset(span[1] - 1);
  return [fromCh, verseAtOffset(fromCh, span[0]), toCh, verseAtOffset(toCh, span[1] - 1)];
}
function readingFor(segs, date) {
  if (date < startDateOf(segs)) return "O programa ainda não começou";
  if (date > endDateOf(segs)) return "Programa concluído 🎉";
  const seg = segmentFor(segs, date);
  if (seg.legacy) {
    const r = rangeFor(segs, date);
    if (!r) return "Programa concluído 🎉";
    const a = chapterName(r[0]), b = chapterName(r[1]);
    if (a === b) return a;
    return bookOf(r[0]) === bookOf(r[1]) ? bookOf(r[0]) + " " + chapterOf(r[0]) + "–" + chapterOf(r[1]) : a + " – " + b;
  }
  const span = spanFor(segs, date);
  if (!span) return "Programa concluído 🎉";
  const fromCh = chapterAtOffset(span[0]), toCh = chapterAtOffset(span[1] - 1);
  const fromV = verseAtOffset(fromCh, span[0]), toV = verseAtOffset(toCh, span[1] - 1);
  const fromWhole = fromV === 1, toWhole = toV === VERSES[toCh];
  if (fromCh === toCh) {
    const name = chapterName(fromCh);
    return fromWhole && toWhole ? name : name + ":" + fromV + "–" + toV;
  }
  if (bookOf(fromCh) === bookOf(toCh)) {
    const start = fromWhole ? String(chapterOf(fromCh)) : chapterOf(fromCh) + ":" + fromV;
    const end = toWhole ? String(chapterOf(toCh)) : chapterOf(toCh) + ":" + toV;
    return bookOf(fromCh) + " " + start + "–" + end;
  }
  const start = fromWhole ? chapterName(fromCh) : chapterName(fromCh) + ":" + fromV;
  const end = toWhole ? chapterName(toCh) : chapterName(toCh) + ":" + toV;
  return start + " – " + end;
}
function minutesFor(segs, date) {
  const span = spanFor(segs, date);
  return Math.max(1, Math.round((span ? span[1] - span[0] : 0) / CHARS_PER_MINUTE));
}
function withPaceFrom(segs, fromDate, charsPerDay) {
  const start = startDateOf(segs), end = endDateOf(segs);
  let effective = fromDate < start ? start : fromDate;
  if (effective > end) effective = end;
  const seg = segmentFor(segs, effective);
  let offset;
  if (seg.legacy) { const r = rangeFor(segs, effective); offset = r ? CUM[r[0]] : TOTAL_CHARS; }
  else offset = boundary(seg, Math.max(0, diffDays(seg.startDate, effective)));
  if (offset >= TOTAL_CHARS) offset = CUM[TOTAL_CHAPTERS - 1];
  const result = segs.filter(s => s.startDate < effective);
  result.push(balancedSegment(effective, offset, charsPerDay));
  return result;
}

function charsFor(segs, date) {
  const span = spanFor(segs, date);
  return span ? span[1] - span[0] : 0;
}
function startOffsetFor(segs, date) {
  const seg = segmentFor(segs, date);
  if (seg.legacy) {
    const r = rangeFor(segs, date);
    return r ? CUM[r[0]] : TOTAL_CHARS;
  }
  return boundary(seg, Math.max(0, diffDays(seg.startDate, date)));
}
/* Aplica a lógica do Renato sem mexer no que já foi lido, igual ao
   Android: até hoje fica como está, segmento novo começa amanhã no
   mesmo ponto e com a mesma data de término; programa futuro
   converte inteiro; segmento futuro agendado converte no lugar. */
function migrateSegments(segs, today) {
  const start = startDateOf(segs), end = endDateOf(segs);
  if (today >= end) return segs;
  if (!segs.some(s => (s.logic || 2) < 3)) return segs;
  let anchor = addDays(today, 1);
  if (anchor < start) anchor = start;
  const future = segs.filter(s => s.startDate > today);
  const result = segs.filter(s => s.startDate <= today);
  const atAnchor = segmentFor(segs, anchor);
  const firstFutureDate = future.length ? future[0].startDate : null;
  if ((atAnchor.logic || 2) < 3 && (!firstFutureDate || anchor < firstFutureDate)) {
    const offset = startOffsetFor(segs, anchor);
    const until = future.length ? future[0].startOffset : TOTAL_CHARS;
    const untilDate = future.length ? firstFutureDate : addDays(end, 1);
    const days = diffDays(anchor, untilDate);
    if (days > 0 && offset < until) {
      result.push(balancedExactSegment(anchor, offset, until, days));
    }
  }
  future.forEach((seg, i) => {
    if (seg.logic === 3) { result.push(seg); return; }
    const until = i + 1 < future.length ? future[i + 1].startOffset : TOTAL_CHARS;
    const untilDate = i + 1 < future.length ? future[i + 1].startDate : addDays(end, 1);
    const days = diffDays(seg.startDate, untilDate);
    if (days > 0 && seg.startOffset < until) {
      result.push(balancedExactSegment(seg.startDate, seg.startOffset, until, days));
    } else {
      result.push(seg);
    }
  });
  result.sort((a, b) => a.startDate < b.startDate ? -1 : 1);
  if (serializeSegments(result) === serializeSegments(segs)) return segs;
  return result;
}
/* Só quem criou o programa aplica a migração da divisão. Convidado
   abrindo programa ainda não migrado vê a divisão atual (a mesma
   que o dono vê), sem gravar nada no programa alheio: se gravasse,
   ou a nuvem recusava em loop a cada redesenho (aviso repetindo e
   gastando cota) ou sobrescrevia edição do dono com a cópia velha
   dele. Quando o dono abrir e migrar, o segmento novo chega pro
   convidado pela sincronização e os dois passam a ver o mesmo. */
function segmentsForProgram(segs, today, isOwner) {
  if (!isOwner) return { segments: segs, applyMigration: false };
  const migrated = migrateSegments(segs, today);
  return { segments: migrated, applyMigration: migrated !== segs };
}
/* Operação de programa na fila cuja gravação pertence a outro
   dono: só pode ter nascido da versão antiga, em que convidado
   tentava migrar o programa alheio. Não sobe nunca — é descartada
   ao carregar a fila, desfazendo o efeito local dela. Operação do
   próprio dono (inclusive a da migração, que só leva "segments")
   e as de marcação/comentário/saída não são afetadas. */
function isForeignProgramOp(op, uid) {
  return !!op && op.kind === "program" && !!op.fields
    && !!op.fields.ownerUid && op.fields.ownerUid !== uid;
}

/* Título da leitura do dia na inicial (v2.36): a quebra de linha só
   pode acontecer depois do travessão, nunca no meio do nome do
   livro — espaços dentro de cada lado viram espaço inquebrável e
   sobra o espaço comum depois do "–" como ponto de quebra.
   Ex.: "1 Tessalonicenses 3 –" / "2 Tessalonicenses 3". */
function readingTitleWrap(title) {
  return String(title).split(" – ")
    .map(part => part.replace(/ /g, "\u00a0")).join(" – ");
}

/* ---------- TAGs do cartão (v2.31; ritmo fora do chip na v2.36) ---------- */
function paceMinutes(charsPerDay) {
  const minutes = charsPerDay / CHARS_PER_MINUTE;
  const number = minutes === Math.floor(minutes) ? String(minutes)
    : minutes.toFixed(1).replace(".", ",");
  return "≈" + number + " min/dia";
}
function programTags(percent, doneDays, totalDays, overdueDays, charsPerDay) {
  const done = Math.max(0, doneDays), total = Math.max(0, totalDays);
  const remaining = Math.max(0, total - done);
  const pct = Math.max(0, Math.min(100, percent));
  const tags = [pct + "% concluído",
    "✓ " + done + (done === 1 ? " dia lido" : " dias lidos"),
    remaining === 1 ? "Falta 1 dia" : "Faltam " + remaining + " dias"];
  if (remaining === 0 && total > 0) tags.push("Concluído 🎉");
  else if (overdueDays > 0) tags.push("⏳ " + overdueDays + (overdueDays === 1 ? " dia atrasado" : " dias atrasados"));
  else tags.push("Em dia ✓");
  /* Ritmo fora do chip (v2.36): o ≈min fica na linha da leitura
     de hoje. charsPerDay continua no parâmetro por compatibilidade. */
  return tags;
}

/* Leitura da frente do cartão (v2.59, ideia do Renato): havendo
   dia passado sem marcação, a atrasada mais antiga vem na frente;
   concluindo, a próxima assume, até chegar na do dia. Sem atraso,
   a frente é hoje. marks: Set ou lista de datas ISO. */
function frontReading(start, end, today, marks) {
  const set = marks instanceof Set ? marks : new Set(marks || []);
  let overdue = 0, first = null;
  for (let d = start; d < today && d <= end; d = addDays(d, 1)) {
    if (!set.has(d)) { overdue++; if (!first) first = d; }
  }
  return { date: first || today, overdue, isOverdue: !!first };
}

/* ---------- copiar leitura para ouvir (v2.25–v2.35) ---------- */
const displayBook = b => b === "Salmos" ? "Salmo" : b;
function listeningSummary(chapters) {
  const first = chapters[0], last = chapters[chapters.length - 1];
  const startsMid = first.firstVerse > 1;
  const endsMid = last.lastVerse < last.lastChapterVerse;
  const firstBook = bookOf(first.global), lastBook = bookOf(last.global);
  if (chapters.length === 1) {
    if (!startsMid && !endsMid) return displayBook(firstBook) + ", capítulo " + first.chapterNumber + ".";
    if (startsMid && endsMid) return displayBook(firstBook) + " " + first.chapterNumber + ", versículos " + first.firstVerse + " a " + last.lastVerse + ".";
    if (startsMid) return displayBook(firstBook) + " " + first.chapterNumber + ", a partir do versículo " + first.firstVerse + ".";
    return displayBook(firstBook) + ", capítulo " + first.chapterNumber + ", até o versículo " + last.lastVerse + ".";
  }
  if (first.book === last.book) {
    const joiner = chapters.length === 2 ? " e " : " ao ";
    if (!startsMid && !endsMid) return firstBook + ", capítulos " + first.chapterNumber + joiner + last.chapterNumber + ".";
    if (!startsMid) return firstBook + ", capítulos " + first.chapterNumber + joiner + last.chapterNumber + ", até o versículo " + last.lastVerse + ".";
    return displayBook(firstBook) + ", capítulo " + first.chapterNumber + ", a partir do versículo " + first.firstVerse + ", até o capítulo " + last.chapterNumber + (endsMid ? ", versículo " + last.lastVerse : "") + ".";
  }
  return "De " + displayBook(firstBook) + ", capítulo " + first.chapterNumber
    + (startsMid ? ", a partir do versículo " + first.firstVerse : "")
    + ", até " + displayBook(lastBook) + ", capítulo " + last.chapterNumber
    + (endsMid ? ", versículo " + last.lastVerse : "") + ".";
}
/* range = [capGlobalIni, versIni, capGlobalFim, versFim];
   chapterVerses(global) -> array de textos (índice 0 = versículo 1) */
function listeningText(programName, range, chapterVerses) {
  if (!range || range.length < 4) return "";
  const chapters = [];
  for (let ch = range[0]; ch <= range[2]; ch++) {
    const verses = chapterVerses(ch) || [];
    if (!verses.length) continue;
    const from = ch === range[0] ? range[1] : 1;
    const to = ch === range[2] ? range[3] : verses.length;
    let lastChapterVerse = -1;
    verses.forEach((raw, i) => { if (raw && String(raw).trim()) lastChapterVerse = i + 1; });
    let firstVerse = -1, lastVerse = -1;
    const parts = [];
    for (let v = Math.max(1, from); v <= to && v <= verses.length; v++) {
      let text = String(verses[v - 1] || "").trim();
      if (!text) continue; /* João 8 começa no 12: 1–11 vazios são pulados */
      if (text.startsWith(v + " ")) text = text.slice(String(v).length + 1).trim();
      if (!text) continue;
      if (firstVerse < 0) firstVerse = v;
      lastVerse = v;
      parts.push(text);
    }
    if (!parts.length) continue;
    chapters.push({ global: ch, book: bookIndexOf(ch), chapterNumber: chapterOf(ch),
      firstVerse, lastVerse, lastChapterVerse, body: parts.join(" ") });
  }
  if (!chapters.length) return "";
  let out = "";
  const name = String(programName || "").trim();
  if (name) out += name + (/[.!?]$/.test(name) ? "" : ".") + "\n\n";
  out += listeningSummary(chapters) + "\n\n";
  let previousBook = -1;
  for (const ch of chapters) {
    if (previousBook >= 0) out += "\n\n... <break time=\"1.0s\" />\n\n";
    if (ch.book !== previousBook && ch.firstVerse > 1)
      out += displayBook(bookOf(ch.global)) + " " + ch.chapterNumber;
    else if (ch.book !== previousBook)
      out += displayBook(bookOf(ch.global)) + ", capítulo " + ch.chapterNumber;
    else out += "Capítulo " + ch.chapterNumber;
    if (ch.firstVerse > 1) out += ", a partir do versículo " + ch.firstVerse;
    out += ". " + ch.body;
    previousBook = ch.book;
  }
  return out;
}

/* ---------- convite / símbolo / nomes ---------- */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 12;
function normalizeInviteCode(typed) {
  return String(typed || "").toUpperCase().split("").filter(c => CODE_ALPHABET.includes(c)).join("");
}
const isPlausibleInviteCode = code => !!code && code.length === CODE_LENGTH;
function newInviteCode(rand) {
  const bytes = new Uint8Array(CODE_LENGTH);
  (rand || (b => crypto.getRandomValues(b)))(bytes);
  return Array.from(bytes, b => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}
const formatInviteCode = code => code.replace(/(.{4})(.{4})(.{4})/, "$1-$2-$3");
const SHARED_SYMBOLS = ["💜", "🤝", "👥", "⭐", "📚"];
const normalizeSharedSymbol = s => SHARED_SYMBOLS.includes(String(s || "").trim()) ? String(s).trim() : "💜";
const togetherLabel = (symbol, cap) => {
  const label = normalizeSharedSymbol(symbol) === "💜" ? "lido juntos" : "lido em conjunto";
  return cap ? label[0].toUpperCase() + label.slice(1) : label;
};
function joinNames(names) {
  if (!names.length) return "";
  if (names.length === 1) return names[0];
  return names.slice(0, -1).join(", ") + " e " + names[names.length - 1];
}
function readersLabel(names, today) {
  if (!names.length) return "";
  const verb = names.length === 1 ? "já leu" : "já leram";
  return "✓ " + joinNames(names) + " " + verb + (today ? " hoje" : " neste dia");
}
/* id local que o Android usa para um programa da nuvem (chaves de
   cor/traço em settingsJson): próprio = sufixo do cloudId; de outra
   pessoa = o próprio cloudId (ensureLocalProgram). */
function localIdFor(cloudId, ownerUid, myUid) {
  if (ownerUid === myUid && cloudId.startsWith(myUid + "_")) return cloudId.slice(myUid.length + 1);
  return cloudId;
}
function stripSeededCompletedReadings(raw) {
  return String(raw || "").split("\n").filter(line => !/^Leitura completa (?:[1-9]|10)\|\|$/.test(line.trim())).join("\n");
}
function currentStreak(marks, today) {
  let d = today;
  if (!marks.has(d)) d = addDays(d, -1);
  let streak = 0;
  while (marks.has(d)) { streak++; d = addDays(d, -1); }
  return streak;
}

/* ---------- conquistas (mesmo critério do Android v2.53) ----------
   Sequência vale a melhor já alcançada contando todos os
   programas; dias são a união das marcações com os períodos do
   registro de leituras completas (desde a primeira registrada),
   nunca menos que a conta antiga; Leitor rápido = leitura
   completa em até 6 meses; Juntos até o fim = programa
   compartilhado da Bíblia inteira concluído. */
function parseReadingDate(raw) {
  const v = String(raw || "").trim();
  let m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return m[3] + "-" + m[2] + "-" + m[1];
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  return null;
}
function formatReadingDate(iso) {
  if (!iso) return "";
  const p = iso.split("-");
  return p[2] + "/" + p[1] + "/" + p[0];
}
function suggestedReadingEnd(startIso) {
  if (!startIso) return null;
  const p = startIso.split("-").map(Number);
  const d = new Date(Date.UTC(p[0] + 1, p[1] - 1, p[2]));
  return fmtDate(d.getTime() - DAY);
}
/* Duração da leitura completa em dias, contando início e término
   (selinho do quadradinho); 0 sem datas válidas. */
function readingDurationDays(startRaw, endRaw) {
  const start = parseReadingDate(startRaw), end = parseReadingDate(endRaw);
  if (!start || !end || end < start) return 0;
  return Math.round((Date.parse(end) - Date.parse(start)) / DAY) + 1;
}
/* Duração aproximada em palavras pros detalhes da linha do
   tempo: "cerca de 1 ano", "cerca de 1 ano e 4 meses". */
function readingDurationApprox(days) {
  if (!days || days <= 0) return "";
  const months = Math.round(days / 30.4375);
  if (months < 1) return "cerca de " + days + (days === 1 ? " dia" : " dias");
  const years = Math.floor(months / 12), rest = months % 12;
  let out = "cerca de ";
  if (years > 0) {
    out += years + (years === 1 ? " ano" : " anos");
    if (rest > 0) out += " e ";
  }
  if (rest > 0) out += rest + (rest === 1 ? " mês" : " meses");
  return out;
}
function withinSixMonths(startIso, endIso) {
  if (!startIso || !endIso || endIso < startIso) return false;
  const p = startIso.split("-").map(Number);
  const limit = fmtDate(Date.UTC(p[0], p[1] - 1 + 6, p[2]) - DAY);
  return endIso <= limit;
}
function bestStreak(days) {
  let best = 0;
  for (const d of days) {
    if (days.has(addDays(d, -1))) continue;
    let run = 0, cursor = d;
    while (days.has(cursor)) { run++; cursor = addDays(cursor, 1); }
    if (run > best) best = run;
  }
  return best;
}
function achievementsCompute({ markDays, markedDaysSum, firstProgramMarkDays,
    readings, sharedProgramCompleted, today }) {
  readings = readings || [];
  const completed = readings.length;
  const days = new Set();
  for (const d of markDays || []) if (d && d <= today) days.add(d);
  let firstReadingDate = null, fastReader = false;
  /* Dias só do período registrado (leitura diária presumida):
     data derivada deles é calculada (≈), v2.62. */
  const registryDays = new Set(), readingEnds = [];
  let fastReaderEnd = null;
  for (const r of readings) {
    const start = parseReadingDate(r.start), end = parseReadingDate(r.end);
    if (start && (!firstReadingDate || start < firstReadingDate)) firstReadingDate = start;
    if (withinSixMonths(start, end)) {
      fastReader = true;
      if (end && (!fastReaderEnd || end < fastReaderEnd)) fastReaderEnd = end;
    }
    if (end) readingEnds.push(end);
    if (start && end && end >= start) {
      const capped = end > today ? today : end;
      const span = diffDays(start, capped);
      if (span >= 0 && span <= 20000) {
        for (let d = start; d <= capped; d = addDays(d, 1)) {
          days.add(d); registryDays.add(d);
        }
      }
    }
  }
  const oldTotal = Math.max(0, markedDaysSum || 0);
  const totalDays = Math.max(oldTotal, days.size);
  const current = currentStreak(days, today);
  const best = Math.max(bestStreak(days), current);
  const firstMarks = firstProgramMarkDays ? firstProgramMarkDays.size : 0;
  const oldBooks = Math.min(66, Math.floor(firstMarks / 12));
  const books = completed >= 1 ? 66 : oldBooks;
  const oldStreak = currentStreak(firstProgramMarkDays || new Set(), today);
  const items = [], legacyUnlockedIds = new Set();
  /* Progresso real do certificado (v2.60), igual ao Android:
     atual limitado ao critério, porcentagem e o que falta. */
  const missing = (current, target, unit) => {
    const left = Math.max(0, target - current);
    return (left === 1 ? "Falta " : "Faltam ") + left + " " + unit
      + " pra conquistar esta medalha.";
  };
  /* Datas das conquistas calculadas dos dados (v2.62, ideia do
     Renato em 27/12/2026), igual ao Android: sequência no dia em
     que o trecho contínuo atingiu o critério; total de dias no
     dia em que a contagem acumulada atingiu o número; Bíblia
     inteira/vezes no término da leitura completa correspondente;
     livros/grupos no término da primeira leitura completa (ou na
     marcação em que a estimativa de livros fechou). Sem dado que
     sustente, sem data — nunca inventa. */
  const unlockDates = {}, estimatedDates = new Set();
  const sortedDays = [...days].sort();
  const registryOnly = new Set([...registryDays]
    .filter(d => !(markDays && markDays.has(d))));
  const streakDate = n => {
    let runStart = null, previous = null, run = 0;
    for (const d of sortedDays) {
      if (previous && diffDays(previous, d) === 1) run++;
      else { runStart = d; run = 1; }
      if (run >= n) return addDays(runStart, n - 1);
      previous = d;
    }
    return null;
  };
  for (const n of [3, 7, 14, 30, 90, 180, 365, 730]) {
    const date = streakDate(n);
    if (date) {
      unlockDates["seq-" + n] = date;
      for (let d = addDays(date, -(n - 1)); d <= date; d = addDays(d, 1))
        if (registryOnly.has(d)) { estimatedDates.add("seq-" + n); break; }
    }
  }
  for (const n of [30, 100, 500, 1000, 5000]) {
    if (sortedDays.length >= n) {
      unlockDates["dias-" + n] = sortedDays[n - 1];
      if (sortedDays.slice(0, n).some(d => registryOnly.has(d)))
        estimatedDates.add("dias-" + n);
    }
  }
  readingEnds.sort();
  const firstEnd = readingEnds.length ? readingEnds[0] : null;
  if (firstEnd) for (const id of ["biblia-1", "biblia-ano", "grupo-paulo",
      "grupo-poeticos", "grupo-realeza", "grupo-profetas",
      "grupo-evangelhos", "grupo-hebraico", "grupo-grego"])
    unlockDates[id] = firstEnd;
  if (fastReaderEnd) unlockDates["biblia-rapido"] = fastReaderEnd;
  for (const n of [10, 20, 30, 40])
    if (readingEnds.length >= n) unlockDates["biblia-" + n] = readingEnds[n - 1];
  for (const n of [1, 5, 10, 20, 30]) {
    if (completed >= 1) {
      if (firstEnd) unlockDates["livros-" + n] = firstEnd;
    } else if (firstProgramMarkDays) {
      const firstSorted = [...firstProgramMarkDays]
        .filter(d => d && d <= today).sort();
      if (firstSorted.length >= n * 12) {
        unlockDates["livros-" + n] = firstSorted[n * 12 - 1];
        estimatedDates.add("livros-" + n);
      }
    }
  }
  const add = (id, section, title, desc, shortDesc, unlocked, legacy,
      progressCurrent, progressTarget, progressUnit, missingText) => {
    const target = Math.max(1, progressTarget || 1);
    const current = Math.max(0, Math.min(progressCurrent || 0, target));
    items.push({ id, section, title, desc, shortDesc, unlocked,
      progressCurrent: current, progressTarget: target,
      progressUnit, missingText,
      unlockDate: unlocked ? (unlockDates[id] || null) : null,
      unlockDateEstimated: !!(unlocked && unlockDates[id]
        && estimatedDates.has(id)),
      progressPercent: Math.round(100 * current / target) });
    if (legacy) legacyUnlockedIds.add(id);
  };
  add("seq-3", "Sequência de dias", "Início humilde", "Você leu a Bíblia por 3 dias consecutivos!", "3 dias seguidos", best >= 3, oldStreak >= 3, best, 3, "dias seguidos", missing(best, 3, "dias seguidos"));
  add("seq-7", "Sequência de dias", "Começo nobre", "Você leu a Bíblia por 7 dias consecutivos!", "7 dias seguidos", best >= 7, oldStreak >= 7, best, 7, "dias seguidos", missing(best, 7, "dias seguidos"));
  add("seq-14", "Sequência de dias", "No caminho", "Você leu a Bíblia por duas semanas consecutivas!", "14 dias seguidos", best >= 14, oldStreak >= 14, best, 14, "dias seguidos", missing(best, 14, "dias seguidos"));
  add("seq-30", "Sequência de dias", "Leitor lunar", "Você leu a Bíblia por 30 dias consecutivos!", "30 dias seguidos", best >= 30, oldStreak >= 30, best, 30, "dias seguidos", missing(best, 30, "dias seguidos"));
  add("seq-90", "Sequência de dias", "Estudo épico", "Você leu a Bíblia durante 90 dias seguidos!", "90 dias seguidos", best >= 90, oldStreak >= 90, best, 90, "dias seguidos", missing(best, 90, "dias seguidos"));
  add("seq-180", "Sequência de dias", "Ótimo estudante", "Você estudou a Bíblia durante 180 dias seguidos!", "180 dias seguidos", best >= 180, oldStreak >= 180, best, 180, "dias seguidos", missing(best, 180, "dias seguidos"));
  add("seq-365", "Sequência de dias", "Mestre da leitura", "Você leu a Bíblia todos os dias durante um ano!", "1 ano todo dia", best >= 365, oldStreak >= 365, best, 365, "dias seguidos", missing(best, 365, "dias seguidos"));
  add("seq-730", "Sequência de dias", "Campeão da leitura", "Você leu a Bíblia diariamente sem parar durante 2 anos!", "2 anos sem parar", best >= 730, oldStreak >= 730, best, 730, "dias seguidos", missing(best, 730, "dias seguidos"));
  add("livros-1", "Livros terminados", "Um livro", "Você leu todos os capítulos de 1 livro!", "1 livro", books >= 1, oldBooks >= 1, books, 1, "livros", missing(books, 1, "livros"));
  add("livros-5", "Livros terminados", "Cinco livros", "Você leu todos os capítulos de 5 livros!", "5 livros", books >= 5, oldBooks >= 5, books, 5, "livros", missing(books, 5, "livros"));
  add("livros-10", "Livros terminados", "Dez livros", "Você leu todos os capítulos de 10 livros!", "10 livros", books >= 10, oldBooks >= 10, books, 10, "livros", missing(books, 10, "livros"));
  add("livros-20", "Livros terminados", "Vinte livros", "Você leu todos os capítulos de 20 livros!", "20 livros", books >= 20, oldBooks >= 20, books, 20, "livros", missing(books, 20, "livros"));
  add("livros-30", "Livros terminados", "Trinta livros", "Você leu todos os capítulos de 30 livros!", "30 livros", books >= 30, oldBooks >= 30, books, 30, "livros", missing(books, 30, "livros"));
  for (const [id, groupBooks, groupUnit, title, desc, shortDesc] of [
    ["grupo-paulo", 14, "cartas de Paulo", "Amigo por correspondência", "Você leu todas as cartas de Paulo!", "Cartas de Paulo"],
    ["grupo-poeticos", 5, "livros poéticos", "Poeta", "Você leu todos os livros poéticos!", "Livros poéticos"],
    ["grupo-realeza", 6, "livros de Samuel, Reis e Crônicas", "Realeza", "Você terminou a leitura dos livros: Samuel, Reis e Crônicas.", "Samuel, Reis e Crônicas"],
    ["grupo-profetas", 12, "profetas menores", "Profetas menores", "Você terminou a leitura de todos os profetas menores!", "Profetas menores"],
    ["grupo-evangelhos", 4, "evangelhos", "Evangelista", "Você estudou profundamente todos os quatro evangelhos!", "4 evangelhos"],
    ["grupo-hebraico", 39, "livros hebraicos", "Erudito hebraico", "Você leu todas as Escrituras Hebraico-Aramaicas!", "Escrituras Hebraicas"],
    ["grupo-grego", 27, "livros gregos", "Erudito grego", "Você leu todas as Escrituras Gregas Cristãs!", "Escrituras Gregas"]]) {
    add(id, "Grupos de livros", title, desc, shortDesc, completed >= 1, completed >= 1,
      completed >= 1 ? groupBooks : 0, groupBooks, groupUnit,
      "Termine a Bíblia inteira uma vez pra conquistar esta medalha.");
  }
  add("biblia-1", "Bíblia inteira", "Estudante diligente", "Você leu a Bíblia inteira!", "Bíblia inteira", completed >= 1, completed >= 1, Math.min(completed, 1), 1, "leitura completa",
    "Termine a Bíblia inteira uma vez pra conquistar esta medalha.");
  add("biblia-ano", "Bíblia inteira", "Mestre da Bíblia", "Você leu a Bíblia inteira em um ano!", "Inteira em 1 ano", completed >= 1, completed >= 1, Math.min(completed, 1), 1, "leitura em 1 ano",
    "Termine a Bíblia inteira em um ano pra conquistar esta medalha.");
  add("biblia-rapido", "Bíblia inteira", "Leitor rápido", "Você leu a Bíblia toda em 6 meses!", "Inteira em 6 meses", fastReader, false, fastReader ? 1 : 0, 1, "leitura em 6 meses",
    "Termine a Bíblia inteira em até 6 meses pra conquistar esta medalha.");
  add("biblia-juntos", "Bíblia inteira", "Juntos até o fim", "Você leu a Bíblia toda com alguém!", "Bíblia toda com alguém", !!sharedProgramCompleted, false,
    sharedProgramCompleted ? 1 : 0, 1, "leitura com alguém",
    "Termine um programa compartilhado da Bíblia inteira pra conquistar esta medalha.");
  /* Tema de crescimento (v2.61, escolhido pelo Renato em
     26/12/2026): só título e mensagem, critério igual. */
  const missingGrowth = (current, target, goal) => {
    const left = Math.max(0, target - current);
    return (left === 1 ? "Falta 1 leitura completa"
      : "Faltam " + left + " leituras completas") + " pra " + goal + ".";
  };
  add("biblia-10", "Bíblia inteira", "Raízes profundas",
    "Você leu a Bíblia inteira 10 vezes! Como uma árvore bem plantada, suas raízes na Palavra de Jeová estão cada vez mais profundas. Que ele continue abençoando sua perseverança.",
    "10 vezes", completed >= 10, completed >= 10, completed, 10, "leituras completas",
    missingGrowth(completed, 10, "aprofundar suas raízes na Palavra"));
  add("biblia-20", "Bíblia inteira", "Crescendo na Palavra",
    "Vinte vezes pela Bíblia inteira! Sua leitura continua crescendo, fortalecida pela Palavra de Jeová. Continue firme, dia após dia.",
    "20 vezes", completed >= 20, completed >= 20, completed, 20, "leituras completas",
    missingGrowth(completed, 20, "continuar crescendo na Palavra"));
  add("biblia-30", "Bíblia inteira", "Fruto abundante",
    "Trinta leituras completas! A Palavra de Jeová tem produzido fruto abundante na sua vida. Que ele continue abençoando sua constância.",
    "30 vezes", completed >= 30, completed >= 30, completed, 30, "leituras completas",
    missingGrowth(completed, 30, "colher esse fruto abundante"));
  add("biblia-40", "Bíblia inteira", "Árvore frondosa",
    "Quarenta vezes pela Bíblia inteira! Como uma árvore frondosa, sua vida tem sido fortalecida e abrigada pela Palavra de Jeová. Que ele continue guiando seus passos.",
    "40 vezes", completed >= 40, completed >= 40, completed, 40, "leituras completas",
    missingGrowth(completed, 40, "se tornar essa árvore frondosa"));
  add("dias-30", "Total de dias de leitura", "Ótima conquista!", "Que grande conquista! Você já leu por 30 dias!", "30 dias", totalDays >= 30, oldTotal >= 30, totalDays, 30, "dias de leitura",
    missing(totalDays, 30, "dias de leitura"));
  add("dias-100", "Total de dias de leitura", "Campeão da leitura", "Continue assim! Você já leu por 100 dias!", "100 dias", totalDays >= 100, oldTotal >= 100, totalDays, 100, "dias de leitura",
    missing(totalDays, 100, "dias de leitura"));
  add("dias-500", "Total de dias de leitura", "Herói espiritual", "Você é um herói! 500 dias de leitura da Bíblia!", "500 dias", totalDays >= 500, oldTotal >= 500, totalDays, 500, "dias de leitura",
    missing(totalDays, 500, "dias de leitura"));
  add("dias-1000", "Total de dias de leitura", "Fé invencível", "Você alcançou 1000 dias em sua leitura da Bíblia!", "1.000 dias", totalDays >= 1000, oldTotal >= 1000, totalDays, 1000, "dias de leitura",
    missing(totalDays, 1000, "dias de leitura"));
  add("dias-5000", "Total de dias de leitura", "Fenômeno espiritual", "Você é um fenômeno espiritual! 5000 dias de leitura da Bíblia!", "5.000 dias", totalDays >= 5000, oldTotal >= 5000, totalDays, 5000, "dias de leitura",
    missing(totalDays, 5000, "dias de leitura"));
  return { completed, totalDays, currentStreak: current, bestStreak: best,
    booksDone: books, firstReadingDate, items, legacyUnlockedIds };
}
function newlyUnlocked(items, seenIds, pendingIds) {
  return items.filter(i => i.unlocked && !seenIds.has(i.id)
    && !(pendingIds || []).includes(i.id)).map(i => i.id);
}
function readingAlreadyRegistered(readings, programStart, programEnd) {
  const span = Math.max(1, diffDays(programStart, programEnd) + 1);
  for (const r of readings || []) {
    const start = parseReadingDate(r.start), end = parseReadingDate(r.end);
    if (!start && !end) continue;
    if (start === programStart || end === programEnd) return true;
    if (start && end && end >= start) {
      const overlap = diffDays(start > programStart ? start : programStart,
        end < programEnd ? end : programEnd) + 1;
      if (overlap > span / 2) return true;
    }
  }
  return false;
}

const normalizeText = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();


/* ---------- JW Library (mesmo link do Android, v2.21) ----------
   jwlibrary:///finder?bible=BBCCCVVV&wtlocale=T (BB livro 01-66,
   CCC capítulo, VVV versículo; intervalo início-fim). wtlocale=T é
   português. Sem o JW Library, a reserva é o mesmo trecho no jw.org. */
function jwCode(globalChapter, verse) {
  const book = bookIndexOf(globalChapter) + 1;
  const chapter = chapterOf(globalChapter);
  return String(book).padStart(2, "0") + String(chapter).padStart(3, "0")
    + String(Math.max(1, verse)).padStart(3, "0");
}
function jwBibleParam(verseRange) {
  if (!verseRange) return null;
  const start = jwCode(verseRange[0], verseRange[1]);
  const end = jwCode(verseRange[2], verseRange[3]);
  return start === end ? start : start + "-" + end;
}
function jwDeepLink(verseRange) {
  const param = jwBibleParam(verseRange);
  return param ? "jwlibrary:///finder?bible=" + param + "&wtlocale=T" : null;
}
function jwWebLink(verseRange) {
  const param = jwBibleParam(verseRange);
  return param ? "https://www.jw.org/finder?wtlocale=T&bible=" + param : null;
}

/* ---------- fila de sincronização ----------
   Lotes de até 400 escritas (limite do Firestore é 500 por lote).
   Pais antes dos filhos: programa/usuário sobem antes de marcações
   e comentários, senão a regra que consulta o programa recusa.
   Erro permanente (sem permissão, documento sumiu, argumento
   inválido) descarta só aquela operação; cota/internet guardam a
   fila inteira para tentar de novo depois. */
function chunkOps(ops, size) {
  const out = [];
  for (let i = 0; i < ops.length; i += size) out.push(ops.slice(i, i + size));
  return out;
}
const OP_ORDER = { program: 0, user: 1, leave: 2, mark: 3, comment: 4 };
function orderOps(ops) {
  return ops.slice().sort((a, b) =>
    (OP_ORDER[a.kind] ?? 9) - (OP_ORDER[b.kind] ?? 9));
}
function isPermanentSyncError(e) {
  const code = String((e && e.code) || "");
  return code.includes("permission-denied") || code.includes("not-found")
    || code.includes("invalid-argument") || code.includes("already-exists");
}
function isTransientSyncError(e) {
  const code = String((e && e.code) || "");
  return code.includes("resource-exhausted") || code.includes("unavailable")
    || code.includes("deadline-exceeded") || code.includes("aborted")
    || code.includes("network") || code.includes("internal");
}


/* Reflexão com versículos na íntegra: guarda referência E texto
   completo de cada versículo marcado (um ou vários), mesmo formato
   do Android: uma linha "capítuloGlobal|versículo|texto" por versículo. */
function sortReflectionVerses(verses) {
  const seen = new Set(), out = [];
  for (const v of verses || []) {
    if (!v || !String(v.text || "").trim()) continue;
    const key = v.chapter + ":" + v.verse;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ chapter: v.chapter, verse: v.verse,
      text: String(v.text).trim().replace(/\s+/g, " ") });
  }
  return out.sort((a, b) => a.chapter - b.chapter || a.verse - b.verse);
}
function serializeReflectionVerses(verses) {
  return sortReflectionVerses(verses)
    .map(v => v.chapter + "|" + v.verse + "|" + v.text).join("\n");
}
function parseStoredReflectionVerses(raw) {
  const out = [];
  for (const line of String(raw || "").split("\n")) {
    const parts = line.split("|");
    if (parts.length < 3) continue;
    const chapter = parseInt(parts[0], 10), verse = parseInt(parts[1], 10);
    if (Number.isNaN(chapter) || Number.isNaN(verse)) continue;
    out.push({ chapter, verse, text: parts.slice(2).join("|") });
  }
  return sortReflectionVerses(out);
}
function reflectionReference(verses) {
  const list = sortReflectionVerses(verses);
  const groups = [];
  for (const v of list) {
    const last = groups[groups.length - 1];
    if (last && last.chapter === v.chapter) last.verses.push(v.verse);
    else groups.push({ chapter: v.chapter, verses: [v.verse] });
  }
  return groups.map(g => chapterName(g.chapter) + ":" + g.verses.join(", ")).join("; ");
}
function parseReflectionReference(reference) {
  const out = [];
  for (const chunk of String(reference || "").split(";")) {
    const part = chunk.trim(), colon = part.lastIndexOf(":");
    if (colon < 0) continue;
    const head = part.slice(0, colon).trim(), tail = part.slice(colon + 1).trim();
    const space = head.lastIndexOf(" ");
    if (space < 0) continue;
    const book = head.slice(0, space).trim();
    const chapter = parseInt(head.slice(space + 1), 10);
    const bookIndex = BOOKS.findIndex(b => b.toLowerCase() === book.toLowerCase());
    if (bookIndex < 0 || !(chapter >= 1) || chapter > CHAPTERS[bookIndex]) continue;
    const global = globalChapter(bookIndex, chapter);
    for (const piece of tail.split(",")) {
      const p = piece.trim().replace(/[–—]/g, "-");
      if (!p) continue;
      const dash = p.indexOf("-");
      if (dash > 0) {
        const from = parseInt(p.slice(0, dash), 10), to = parseInt(p.slice(dash + 1), 10);
        if (!(from >= 1) || !(to >= from) || to - from > 200) continue;
        for (let v = from; v <= to; v++) out.push([global, v]);
      } else {
        const v = parseInt(p, 10);
        if (v >= 1) out.push([global, v]);
      }
    }
  }
  return out;
}

root.LB = { BOOKS, ABBR, CHAPTERS, CHARS, VERSES, TOTAL_CHAPTERS, TOTAL_CHARS, CHARS_PER_MINUTE,
  chunkOps, orderOps, isPermanentSyncError, isTransientSyncError,
  parseDate, fmtDate, addDays, diffDays, todayLocal,
  globalChapter, bookIndexOf, chapterOf, bookOf, chapterName,
  parseSegments, serializeSegments, initialFrom, calibratedCharsPerDay, migrateSegments,
  segmentsForProgram, isForeignProgramOp, charsFor,
  startDateOf, endDateOf, totalDaysOf, segmentFor, paceFor, startOffsetOf,
  rangeFor, verseRangeFor, readingFor, minutesFor, withPaceFrom,
  paceMinutes, programTags, readingTitleWrap, frontReading, listeningText, listeningSummary,
  normalizeInviteCode, isPlausibleInviteCode, newInviteCode, formatInviteCode,
  SHARED_SYMBOLS, normalizeSharedSymbol, togetherLabel, joinNames, readersLabel,
  localIdFor, stripSeededCompletedReadings, currentStreak, normalizeText,
  parseReadingDate, formatReadingDate, suggestedReadingEnd, withinSixMonths,
  readingDurationDays, readingDurationApprox,
  bestStreak, achievementsCompute, newlyUnlocked, readingAlreadyRegistered,
  jwCode, jwBibleParam, jwDeepLink, jwWebLink,
  sortReflectionVerses, serializeReflectionVerses, parseStoredReflectionVerses,
  reflectionReference, parseReflectionReference };
if (typeof module !== "undefined" && module.exports) module.exports = root.LB;
})(typeof window !== "undefined" ? window : globalThis);
