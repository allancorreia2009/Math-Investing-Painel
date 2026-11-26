// CNPJ e CD_CVM conferidos no cadastro oficial de companhias abertas.
export const CVM_ISSUERS = {
  "BBAS3": {
    "cnpj": "00000000000191",
    "code": 1023
  },
  "PETR3": {
    "cnpj": "33000167000101",
    "code": 9512
  },
  "PETR4": {
    "cnpj": "33000167000101",
    "code": 9512
  },
  "VALE3": {
    "cnpj": "33592510000154",
    "code": 4170
  },
  "ITUB4": {
    "cnpj": "60872504000123",
    "code": 19348
  },
  "TAEE11": {
    "cnpj": "07859971000130",
    "code": 20257
  },
  "BBDC4": {
    "cnpj": "60746948000112",
    "code": 906
  },
  "WEGE3": {
    "cnpj": "84429695000111",
    "code": 5410
  },
  "B3SA3": {
    "cnpj": "09346601000125",
    "code": 21610
  },
  "ABEV3": {
    "cnpj": "07526557000100",
    "code": 23264
  },
  "BBSE3": {
    "cnpj": "17344597000194",
    "code": 23159
  },
  "SUZB3": {
    "cnpj": "16404287000155",
    "code": 13986
  },
  "MGLU3": {
    "cnpj": "47960950000121",
    "code": 22470
  },
  "AXIA3": {
    "cnpj": "00001180000126",
    "code": 2437
  },
  "BPAC11": {
    "cnpj": "30306294000145",
    "code": 22616
  },
  "SANB11": {
    "cnpj": "90400888000142",
    "code": 20532
  },
  "PSSA3": {
    "cnpj": "02149205000169",
    "code": 16659
  },
  "PRIO3": {
    "cnpj": "10629105000168",
    "code": 22187
  },
  "CSAN3": {
    "cnpj": "50746577000115",
    "code": 19836
  },
  "UGPA3": {
    "cnpj": "33256439000139",
    "code": 18465
  },
  "VBBR3": {
    "cnpj": "34274233000102",
    "code": 24295
  },
  "EGIE3": {
    "cnpj": "02474103000119",
    "code": 17329
  },
  "CPFE3": {
    "cnpj": "02429144000193",
    "code": 18660
  },
  "VIVT3": {
    "cnpj": "02558157000162",
    "code": 17671
  },
  "TIMS3": {
    "cnpj": "02421421000111",
    "code": 24929
  },
  "LREN3": {
    "cnpj": "92754738000162",
    "code": 8133
  },
  "ASAI3": {
    "cnpj": "06057223000171",
    "code": 25372
  },
  "RADL3": {
    "cnpj": "61585865000151",
    "code": 5258
  },
  "RDOR3": {
    "cnpj": "06047087000139",
    "code": 24821
  },
  "HAPV3": {
    "cnpj": "05197443000138",
    "code": 24392
  },
  "GGBR4": {
    "cnpj": "33611500000119",
    "code": 3980
  },
  "KLBN11": {
    "cnpj": "89637490000145",
    "code": 12653
  },
  "SLCE3": {
    "cnpj": "89096457000155",
    "code": 20745
  },
  "SMTO3": {
    "cnpj": "51466860000156",
    "code": 20516
  },
  "RAIL3": {
    "cnpj": "02387241000160",
    "code": 17450
  },
  "RENT3": {
    "cnpj": "16670085000155",
    "code": 19739
  },
  "CYRE3": {
    "cnpj": "73178600000118",
    "code": 14460
  },
  "TOTS3": {
    "cnpj": "53113791000122",
    "code": 19992
  },
  "EMBR3": {
    "cnpj": "07689002000189",
    "code": 20087
  },
  "ENEV3": {
    "cnpj": "04423567000121",
    "code": 21237
  },
  "FLRY3": {
    "cnpj": "60840055000131",
    "code": 21881
  },
  "ALPA4": {
    "cnpj": "61079117000105",
    "code": 10456
  },
  "VIVA3": {
    "cnpj": "33839910000111",
    "code": 24805
  },
  "DIRR3": {
    "cnpj": "16614075000100",
    "code": 21350
  },
  "CMIG4": {
    "cnpj": "17155730000164",
    "code": 2453
  },
  "CSNA3": {
    "cnpj": "33042730000104",
    "code": 4030
  },
  "SBSP3": {
    "cnpj": "43776517000180",
    "code": 14443
  },
  "EQTL3": {
    "cnpj": "03220438000173",
    "code": 20010
  },
  "USIM5": {
    "cnpj": "60894730000105",
    "code": 14320
  },
  "MULT3": {
    "cnpj": "07816890000153",
    "code": 20982
  }
};
export function symbolsForCvmRow(row) {
  const cnpj=String(row.CNPJ_CIA || '').replace(/\D/g,'');
  const code=Number(row.CD_CVM);
  return Object.entries(CVM_ISSUERS)
    .filter(([,issuer])=>cnpj===issuer.cnpj && (!code || issuer.code===code))
    .map(([symbol])=>symbol);
}

