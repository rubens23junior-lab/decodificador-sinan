// Saídas com tipos (Parquet, Stata e RDS), com dados fictícios.
// Cada arquivo é lido de volta aqui mesmo: o Parquet com a biblioteca hyparquet,
// e o Stata e o RDS com leitores mínimos escritos para o teste. A leitura no R
// (arrow, haven e readRDS) foi conferida à parte, coluna por coluna.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'fflate';
import { parquetReadObjects, parquetMetadata } from 'hyparquet';
import { processar } from '../src/processar.js';
import { juntar } from '../src/saida/zip.js';
import { lerXlsx } from '../ferramentas/ler-xlsx.js';
import { nomesSeguros } from '../src/saida/tipada.js';
import { valoresDosNiveis } from '../src/saida/dta.js';
import { criarDBF } from './auxiliares/ficticios.js';
import { dicionarioFicticio, tabelasFicticias, COLUNAS_ARQUIVO } from './auxiliares/dicionario-ficticio.js';

const CAMPOS = COLUNAS_ARQUIVO.map((nome) => ({ nome, tipo: nome.startsWith('DT_') ? 'D' : 'C', tamanho: nome === 'ID_UNIDADE' ? 7 : 8 }));
const REGISTROS = [
  ['X99', '20250115', '4025', '01', '1', '99', '990001', '1234567', '0042'],
  ['X99', '20250230', '3009', '9', '7', '99', '990000', '', ''],
  ['X99', '', '', '', '', '', '', '', ''],
];
const AGORA = new Date(2026, 10, 1, 10, 30);
const NOMES = ['id_agravo', 'dt_notific', 'nu_idade_n', 'idade_anos', 'cs_escol', 'febre', 'sg_uf', 'id_mn_resi', 'id_unidade', 'id_regiona', 'regiao_res'];
const DIA_15_01_2025 = Date.UTC(2025, 0, 15) / 86400000;

function rodar(saida) {
  return processar({
    bytes: criarDBF(CAMPOS, REGISTROS), nomeArquivo: 'f.dbf', dic: dicionarioFicticio(), tabelas: tabelasFicticias(),
    opcoes: { saida, manterOriginais: false }, versaoFerramenta: '0.0.0-teste', agora: AGORA,
  });
}

function conferirApoio(r, extensao) {
  assert.equal(r.arquivos.length, 2);
  assert.equal(r.arquivos[0].nome, `agravo_ficticio_decodificado_2026-11-01.${extensao}`);
  assert.equal(r.arquivos[1].nome, 'agravo_ficticio_decodificado_2026-11-01_apoio.xlsx');
  const abas = lerXlsx(juntar(r.arquivos[1].partes));
  const resumo = Object.fromEntries(abas['Resumo'].slice(1).map((l) => [l[0], l[1]]));
  assert.match(resumo['Formato da saída'], extensao === 'rds' ? /só para o R/ : /\.(parquet|dta)/);
  assert.equal(resumo['Datas impossíveis ou inválidas deixadas vazias (o valor original está na aba Inconsistências)'], '1');
  assert.ok(abas['Inconsistências'].some((l) => l[0] === 'DT_NOTIFIC' && l[2] === '20250230'));
}

test('Parquet: tipos certos, rótulos traduzidos e data inválida vazia', async () => {
  const r = rodar('parquet');
  conferirApoio(r, 'parquet');
  const bytes = juntar(r.arquivos[0].partes);
  const file = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const meta = parquetMetadata(file);
  assert.deepEqual(meta.schema.slice(1).map((s) => s.name), NOMES);
  assert.equal(meta.schema.find((s) => s.name === 'dt_notific').converted_type, 'DATE');
  assert.equal(meta.schema.find((s) => s.name === 'idade_anos').type, 'DOUBLE');
  assert.match(meta.key_value_metadata.find((k) => k.key === 'rotulos_das_colunas').value, /"dt_notific":"Data da notificação"/);
  const linhas = await parquetReadObjects({ file });
  assert.equal(linhas.length, 3);
  assert.equal(linhas[0].id_agravo, 'Fictício');
  assert.equal(new Date(linhas[0].dt_notific).getTime(), DIA_15_01_2025 * 86400000);
  assert.equal(linhas[0].idade_anos, 25);
  assert.equal(linhas[0].nu_idade_n, '25 anos');
  assert.equal(linhas[0].febre, 'Sim');
  assert.equal(linhas[0].id_regiona, '0042', 'código sem tabela fica como texto, com os zeros');
  assert.equal(linhas[1].dt_notific, null, 'data impossível fica vazia');
  assert.equal(linhas[1].febre, '7', 'código desconhecido fica como veio');
  assert.equal(linhas[2].febre, null);
});

// ---- leitor mínimo do .dta (formato 118), só para o teste
function lerDta(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const txt = (i, n) => new TextDecoder().decode(b.subarray(i, i + n)).replace(/\0.*$/s, '');
  assert.equal(txt(0, 39), '<stata_dta><header><release>118</releas');
  const posK = new TextDecoder('latin1').decode(b.subarray(0, 200)).indexOf('<K>') + 3;
  const K = v.getUint16(posK, true);
  const N = Number(v.getBigUint64(posK + 2 + 7, true));
  const mapa = new TextDecoder('latin1').decode(b).indexOf('<map>') + 5;
  const pos = Array.from({ length: 14 }, (_, i) => Number(v.getBigUint64(mapa + 8 * i, true)));
  const tipos = Array.from({ length: K }, (_, i) => v.getUint16(pos[2] + 16 + 2 * i, true));
  const nomes = Array.from({ length: K }, (_, i) => txt(pos[3] + 10 + 129 * i, 129));
  const formatos = Array.from({ length: K }, (_, i) => txt(pos[5] + 9 + 57 * i, 57));
  const nomesRot = Array.from({ length: K }, (_, i) => txt(pos[6] + 19 + 129 * i, 129));
  const rotulos = Array.from({ length: K }, (_, i) => txt(pos[7] + 17 + 321 * i, 321));
  const largura = tipos.map((t) => (t <= 2045 ? t : t === 65526 ? 8 : 4));
  const linhas = [];
  let p = pos[9] + 6;
  for (let r = 0; r < N; r++) {
    const linha = {};
    tipos.forEach((t, k) => {
      if (t <= 2045) linha[nomes[k]] = txt(p, t);
      else if (t === 65526) linha[nomes[k]] = v.getFloat64(p, true);
      else linha[nomes[k]] = v.getInt32(p, true);
      p += largura[k];
    });
    linhas.push(linha);
  }
  assert.equal(txt(p, 7), '</data>');
  const conjuntos = {};
  let q = pos[11] + 14;
  while (txt(q, 5) === '<lbl>') {
    const tam = v.getInt32(q + 5, true);
    const nome = txt(q + 9, 129);
    const t = q + 9 + 129 + 3;
    const n = v.getInt32(t, true);
    const off = Array.from({ length: n }, (_, i) => v.getInt32(t + 8 + 4 * i, true));
    const val = Array.from({ length: n }, (_, i) => v.getInt32(t + 8 + 4 * n + 4 * i, true));
    const base = t + 8 + 8 * n;
    conjuntos[nome] = Object.fromEntries(val.map((x, i) => [x, txt(base + off[i], 32000)]));
    q = t + tam + 6;
  }
  assert.equal(txt(q, 15), '</value_labels>');
  assert.equal(pos[13], b.length, 'o mapa aponta para o fim do arquivo');
  return { K, N, tipos, nomes, formatos, nomesRot, rotulos, linhas, conjuntos };
}

test('Stata: rótulos de valor com o código do dicionário, datas %td e textos', () => {
  const r = rodar('dta');
  conferirApoio(r, 'dta');
  const d = lerDta(juntar(r.arquivos[0].partes));
  assert.equal(d.N, 3);
  assert.deepEqual(d.nomes, NOMES);
  const k = (n) => d.nomes.indexOf(n);
  assert.equal(d.formatos[k('dt_notific')], '%td');
  assert.equal(d.rotulos[k('dt_notific')], 'Data da notificação');
  assert.equal(d.linhas[0].dt_notific, DIA_15_01_2025 + 3653, 'dias desde 01/01/1960');
  assert.equal(d.linhas[1].dt_notific, 2147483621, 'data impossível = "." no Stata');
  assert.equal(d.linhas[0].idade_anos, 25);
  // FEBRE usa a lista sn (1 = Sim, 2 = Não): o código do dicionário vira o valor;
  // o código desconhecido "7" entra como ele mesmo.
  assert.equal(d.nomesRot[k('febre')], 'febre');
  assert.deepEqual(d.conjuntos.febre, { 1: 'Sim', 2: 'Não', 7: '7' });
  assert.equal(d.linhas[0].febre, 1);
  assert.equal(d.linhas[1].febre, 7);
  assert.equal(d.linhas[2].febre, 2147483621);
  // Códigos que não são números (X99) são numerados em ordem.
  assert.deepEqual(d.conjuntos.id_agravo, { 1: 'Fictício' });
  assert.equal(d.linhas[0].id_regiona, '0042');
  assert.ok(d.tipos[k('id_regiona')] <= 2045, 'código sem tabela fica como texto');
});

// ---- leitor mínimo de RDS (serialização do R, versão 3), só para o teste
function lerRds(gz) {
  const b = gunzipSync(gz);
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let p = 0;
  const i32 = () => { const x = v.getInt32(p, false); p += 4; return x; };
  assert.equal(new TextDecoder().decode(b.subarray(0, 2)), 'X\n');
  p = 2;
  assert.equal(i32(), 3);
  i32(); i32();
  const n = i32(); p += n;
  function item() {
    const f = i32();
    const tipo = f & 0xff;
    const temAtr = (f & (1 << 9)) !== 0;
    if (tipo === 254) return null;
    if (tipo === 9) { const len = i32(); if (len === -1) return { na: true }; const s = new TextDecoder().decode(b.subarray(p, p + len)); p += len; return s; }
    if (tipo === 1) return { simbolo: item() };
    if (tipo === 2) {
      const lista = {};
      let atual = f;
      for (;;) {
        const nome = item().simbolo;
        lista[nome] = item();
        atual = i32();
        if ((atual & 0xff) === 254) break;
      }
      return lista;
    }
    const len = i32();
    let valor;
    if (tipo === 13) { valor = []; for (let i = 0; i < len; i++) valor.push(i32()); }
    else if (tipo === 14) {
      valor = [];
      for (let i = 0; i < len; i++) {
        const alto = v.getUint32(p, false); const baixo = v.getUint32(p + 4, false);
        valor.push(alto === 0x7ff00000 && baixo === 0x7a2 ? 'NA' : v.getFloat64(p, false));
        p += 8;
      }
    } else if (tipo === 16) { valor = []; for (let i = 0; i < len; i++) { const s = item(); valor.push(s?.na ? null : s); } }
    else if (tipo === 19) { valor = []; for (let i = 0; i < len; i++) valor.push(item()); }
    else throw new Error(`tipo ${tipo} inesperado`);
    return { valor, atributos: temAtr ? item() : {} };
  }
  const df = item();
  assert.equal(p, b.length, 'leu o arquivo inteiro');
  return df;
}

test('RDS: data.frame com fator, Date, número e texto, e o rótulo de cada coluna', () => {
  const r = rodar('rds');
  conferirApoio(r, 'rds');
  const df = lerRds(juntar(r.arquivos[0].partes));
  assert.deepEqual(df.atributos.class.valor, ['data.frame']);
  assert.deepEqual(df.atributos.names.valor, NOMES);
  assert.deepEqual(df.atributos['row.names'].valor, [-2147483648, -3]);
  const col = (n) => df.valor[NOMES.indexOf(n)];
  const febre = col('febre');
  assert.deepEqual(febre.atributos.class.valor, ['factor']);
  assert.deepEqual(febre.atributos.levels.valor, ['Sim', 'Não', '7'], 'níveis na ordem do dicionário; o desconhecido no fim');
  assert.deepEqual(febre.valor, [1, 3, -2147483648]);
  assert.deepEqual(febre.atributos.label.valor, ['Febre']);
  const dt = col('dt_notific');
  assert.deepEqual(dt.atributos.class.valor, ['Date']);
  assert.deepEqual(dt.valor, [DIA_15_01_2025, 'NA', 'NA']);
  assert.deepEqual(col('idade_anos').valor, [25, 0, 'NA']);
  assert.deepEqual(col('id_regiona').valor, ['0042', null, null]);
});

test('nomes de coluna seguros para R, Python e Stata', () => {
  assert.deepEqual(nomesSeguros(['RESUL_PCR_', 'Data é', '1x', 'a', 'A', '_z']), ['resul_pcr_', 'data_e', 'v_1x', 'a', 'a_2', 'z']);
  assert.equal(nomesSeguros(['x'.repeat(40)])[0].length, 32);
});

test('Stata: valores dos níveis usam o código do dicionário quando é inteiro', () => {
  const cats = [{ codigos: ['M'], rotulo: 'Masculino' }, { codigos: ['F'], rotulo: 'Feminino' }];
  assert.deepEqual(valoresDosNiveis(['Masculino', 'Feminino', 'X'], cats), [1, 2, 3]);
  const nums = [{ codigos: ['1', '01'], rotulo: 'Branca' }, { codigos: ['9'], rotulo: 'Ignorado' }];
  assert.deepEqual(valoresDosNiveis(['Branca', 'Ignorado', '5', 'ABC'], nums), [1, 9, 5, 2]);
});

test('coletor: coluna com muitos valores diferentes passa a 2 bytes sem perder nada', async () => {
  const { criarColetor } = await import('../src/saida/tipada.js');
  const c = criarColetor([{ cabecalho: 'nm', dado: 'texto' }, { cabecalho: 'cat', dado: 'categoria', niveis: ['B', 'A'] }]);
  for (let i = 0; i < 300; i++) c.linha([`nome ${i}`, i % 3 === 0 ? null : i % 3 === 1 ? 'A' : 'Z']);
  const t = c.concluir();
  const [nm, cat] = t.colunas;
  assert.ok(nm.dados instanceof Uint16Array);
  assert.equal(nm.niveis[nm.dados[299] - 1], 'nome 299');
  assert.deepEqual(cat.niveis, ['B', 'A', 'Z'], 'níveis do dicionário primeiro, todos; os de fora no fim');
  assert.deepEqual(Array.from(cat.dados.slice(0, 3)), [0, 2, 3]);
});
