// The hide of every animal: skin (pattern of wildlife_shader.js), k = [cells per metre, depth in metres, tint, blotches], mk = [blotch size, share with patches, share with white socks], glow = eyes at night, lid
export const LOOKS={
horse:{skin:'fur',rough:.62,look:{k:[95,.0012,.22,.16],mk:[2.2,.22,.45,0],lid:0x2a201a}},
deer:{skin:'fur',rough:.80,look:{k:[120,.0016,.36,.16],mk:[5,0,0,17],lid:0x6a4424}},
hare:{skin:'fur',rough:.9,look:{k:[230,.0012,.50,.26],mk:[16,0,0,0],lid:0x8a6a48}},
boar:{skin:'fur',rough:.84,look:{k:[70,.0050,.60,.40],mk:[6,.0,0,0],glow:0x6a2a08,lid:0x1c1612}},
iguana:{skin:'scale',rough:.55,look:{k:[105,.0030,.62,.35],mk:[14,0,0,0],lid:0x5a7a30}},
croc:{skin:'scale',rough:.42,look:{k:[24,.0100,.60,.40],mk:[3,0,0,0],glow:0xff5a10,lid:0x30321f}},
crab:{skin:'shell',rough:.38,look:{k:[170,.0010,.46,.35],mk:[45,0,0,0],lid:0x7a4a20}},
gull:{skin:'feather',rough:.72,look:{k:[62,.0012,.16,.08],mk:[20,0,0,0],lid:0xd8d0c0}},
pelican:{skin:'feather',rough:.76,look:{k:[34,.0024,.34,.22],mk:[8,0,0,0],lid:0x9a8a70}},
heron:{skin:'feather',rough:.74,look:{k:[40,.0016,.14,.08],mk:[8,0,0,0],lid:0xe8e4d8}},
macaw:{skin:'feather',rough:.60,look:{k:[72,.0014,.34,.18],mk:[20,0,0,0],lid:0xd8d0c4}},
bat:{skin:'fur',rough:.82,look:{k:[330,.0012,.42,.30],mk:[30,0,0,0],glow:0xc02010,lid:0x20160f}}};
