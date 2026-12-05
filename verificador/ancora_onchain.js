// Gerado por blockchain/ancorar.py: retrato da âncora do registro na blockchain do laboratório.
var ANCORA_ONCHAIN = {
  "rede": "EVM local (py-evm) \u00b7 rede de teste do laborat\u00f3rio",
  "chain_id": 131277322940537,
  "contrato": "0xF2E246BB76DF876Cef8b38ae84130F4F55De395b",
  "funcao": "ancorarRegistro(bytes32,uint256)",
  "hash_registro": "790c3b766264f01fe8ceb99c4e86f7e36a50f924fdba34a972572faaad7ad875",
  "versao": 3,
  "bloco": 6,
  "tx": "bc076a8062a65513be90781cd84a8ba0418ba90217f015398ce8d76bdec193f0",
  "total_emitido": 52.5,
  "blocos": [
    {
      "numero": 6,
      "hash": "53b493280fe0e298d63dd79068c244a26fbdd908922bfe551daf7e2e8540dbd9",
      "pai": "2d1ce022a6e6c9bbeefe2ca475e52f10002504e504adecd424cf357143dea285",
      "txs": 1,
      "gas": 70297,
      "ts": 1796431333
    },
    {
      "numero": 5,
      "hash": "2d1ce022a6e6c9bbeefe2ca475e52f10002504e504adecd424cf357143dea285",
      "pai": "f1ea58738055abab3b815fa89b1e1b8154220fe7a5035d64ebaccec574eebad5",
      "txs": 1,
      "gas": 62372,
      "ts": 1796431332
    },
    {
      "numero": 4,
      "hash": "f1ea58738055abab3b815fa89b1e1b8154220fe7a5035d64ebaccec574eebad5",
      "pai": "f8bd106f72d1417d428c81b72e24eb18d05257886c08b84f3f35d31fbc6efe4c",
      "txs": 1,
      "gas": 96548,
      "ts": 1796431331
    },
    {
      "numero": 3,
      "hash": "f8bd106f72d1417d428c81b72e24eb18d05257886c08b84f3f35d31fbc6efe4c",
      "pai": "ad85cb2510b9ab75948071652ac8ee11b1e81e81e75f6e1504550b6d24608bdb",
      "txs": 1,
      "gas": 48307,
      "ts": 1796431330
    },
    {
      "numero": 2,
      "hash": "ad85cb2510b9ab75948071652ac8ee11b1e81e81e75f6e1504550b6d24608bdb",
      "pai": "0607cb36d2757f0d5402a71a82104435e1c25de575371d0ff5b06ea60c7e954a",
      "txs": 1,
      "gas": 48295,
      "ts": 1796431329
    },
    {
      "numero": 1,
      "hash": "0607cb36d2757f0d5402a71a82104435e1c25de575371d0ff5b06ea60c7e954a",
      "pai": "2dcd290d0b57aac10a95aef65633a327389c0de29d1e919cce70f25498ed3b91",
      "txs": 1,
      "gas": 1014605,
      "ts": 1796431328
    },
    {
      "numero": 0,
      "hash": "2dcd290d0b57aac10a95aef65633a327389c0de29d1e919cce70f25498ed3b91",
      "pai": "0000000000000000000000000000000000000000000000000000000000000000",
      "txs": 0,
      "gas": 0,
      "ts": 1796431327
    }
  ],
  "transacoes": [
    {
      "hash": "bc076a8062a65513be90781cd84a8ba0418ba90217f015398ce8d76bdec193f0",
      "bloco": 6,
      "de": "Conselho (dono)",
      "funcao": "ancorarRegistro",
      "args": {
        "hash": "790c3b766264f01fe8ceb99c4e86f7e36a50f924fdba34a972572faaad7ad875",
        "versao": 3
      },
      "status": "sucesso",
      "gas": 70297,
      "eventos": [
        "RegistroAncorado"
      ]
    },
    {
      "hash": "0ba56d4e133e5af0584617d6727e3ee0d9e7fa045cd9666f34171db2fdda32be",
      "bloco": 5,
      "de": "Sistema (emissor)",
      "funcao": "emitir",
      "args": {
        "para": "Bruno Teste",
        "cotas": 40.0
      },
      "status": "sucesso",
      "gas": 62372,
      "eventos": [
        "Emissao"
      ]
    },
    {
      "hash": "dd99e6d455c88884d942a509b07ed1b8a4715711e440072089e180ab23d1fe68",
      "bloco": 4,
      "de": "Sistema (emissor)",
      "funcao": "emitir",
      "args": {
        "para": "Ana Teste",
        "cotas": 12.5
      },
      "status": "sucesso",
      "gas": 96548,
      "eventos": [
        "Emissao"
      ]
    },
    {
      "hash": "e3bc2afe5c521152cd14ce79158f6bbb8b9ab4347a3be85f15357658edbde99e",
      "bloco": 3,
      "de": "Conselho (dono)",
      "funcao": "verificarInvestidor",
      "args": {
        "investidor": "Bruno Teste",
        "status": true
      },
      "status": "sucesso",
      "gas": 48307,
      "eventos": [
        "InvestidorVerificado"
      ]
    },
    {
      "hash": "45ff4fb0041aebf8c42a1d536f13bde538c8493eb785afae92db417ad8116689",
      "bloco": 2,
      "de": "Conselho (dono)",
      "funcao": "verificarInvestidor",
      "args": {
        "investidor": "Ana Teste",
        "status": true
      },
      "status": "sucesso",
      "gas": 48295,
      "eventos": [
        "InvestidorVerificado"
      ]
    },
    {
      "hash": "2f187d1f1f843e3e7ab3350f2164607981061dadc74995ee8402a814eb7d8cf5",
      "bloco": 1,
      "de": "Conselho (dono)",
      "funcao": "deploy CotaGLN",
      "args": {
        "emissor": "Sistema (emissor)"
      },
      "status": "sucesso",
      "gas": 1014605,
      "eventos": []
    }
  ],
  "verificados": 2,
  "limite_emissao": 10000,
  "limite_dia": 50000
};
if (typeof module !== 'undefined') module.exports = ANCORA_ONCHAIN;
