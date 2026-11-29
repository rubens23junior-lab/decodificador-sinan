// Saída para o R (.rds): um data.frame gravado no formato de serialização do
// R (versão 3, compactado com gzip), aberto com readRDS(). Só serve para o R.
//
// - Categorias viram fator, com os níveis na ordem do dicionário.
// - Datas viram Date; idade_anos vira número; o resto fica como texto.
// - Cada coluna leva o atributo "label" com o nome legível (como o pacote haven).

import { Gzip } from 'fflate';
import { NA_INT, criarEscritorDeBytes } from './tipada.js';

const NILVALUE = 254;
const SYMSXP = 1;
const LISTSXP = 2;
const CHARSXP = 9;
const INTSXP = 13;
const REALSXP = 14;
const STRSXP = 16;
const VECSXP = 19;
const OBJETO = 1 << 8;
const ATRIBUTOS = 1 << 9;
const ETIQUETA = 1 << 10;
const UTF8 = 1 << 3;
const ASCII = 1 << 6;

/**
 * Grava o .rds.
 * @param {{linhas: number, colunas: object[]}} tabela saída de criarColetor().concluir()
 * @param {(pedaco: Uint8Array) => void} aoSaida
 */
export function gravarRds(tabela, aoSaida) {
  const gz = new Gzip({ level: 6 }, (pedaco) => { if (pedaco.length) aoSaida(pedaco); });
  const e = criarEscritorDeBytes((pedaco) => gz.push(pedaco), { bigEndian: true });
  const codificador = new TextEncoder();
  const N = tabela.linhas;

  const charsxp = (s) => {
    if (s === null) { e.i32(CHARSXP); e.i32(-1); return; }
    const b = codificador.encode(s);
    const ascii = b.every((x) => x < 128);
    e.i32(CHARSXP | ((ascii ? ASCII : UTF8) << 12));
    e.i32(b.length);
    e.bytes(b);
  };
  const strsxp = (lista) => { e.i32(STRSXP); e.i32(lista.length); for (const s of lista) charsxp(s); };
  const simbolo = (nome) => { e.i32(SYMSXP); charsxp(nome); };
  /** Lista de atributos: [[nome, gravarValor], ...] */
  const atributos = (pares) => {
    for (const [nome, gravar] of pares) {
      e.i32(LISTSXP | ETIQUETA);
      simbolo(nome);
      gravar();
    }
    e.i32(NILVALUE);
  };
  const rotulo = (c) => ['label', () => strsxp([c.rotulo])];

  // data.frame = lista (VECSXP) com classe e atributos.
  e.texto('X\n');
  e.i32(3); // versão do formato
  e.i32(4 * 65536); // gravado como se fosse o R 4.0.0
  e.i32(3 * 65536 + 5 * 256); // lido a partir do R 3.5.0
  e.i32(5); e.texto('UTF-8');

  e.i32(VECSXP | OBJETO | ATRIBUTOS);
  e.i32(tabela.colunas.length);
  for (const c of tabela.colunas) {
    if (c.tipo === 'data') {
      e.i32(REALSXP | OBJETO | ATRIBUTOS); e.i32(N);
      for (let i = 0; i < N; i++) { const x = c.dados[i]; if (x === NA_INT) e.bits64(0x7ff00000, 0x7a2); else e.f64(x); }
      atributos([['class', () => strsxp(['Date'])], rotulo(c)]);
    } else if (c.tipo === 'numero') {
      e.i32(REALSXP | ATRIBUTOS); e.i32(N);
      for (let i = 0; i < N; i++) { const x = c.dados[i]; if (Number.isNaN(x)) e.bits64(0x7ff00000, 0x7a2); else e.f64(x); }
      atributos([rotulo(c)]);
    } else if (c.tipo === 'categoria') {
      e.i32(INTSXP | OBJETO | ATRIBUTOS); e.i32(N);
      for (let i = 0; i < N; i++) { const x = c.dados[i]; e.i32(x === 0 ? NA_INT : x); } // número de ordem + 1 = código do fator
      atributos([['levels', () => strsxp(c.niveis)], ['class', () => strsxp(['factor'])], rotulo(c)]);
    } else {
      e.i32(STRSXP | ATRIBUTOS); e.i32(N);
      for (let i = 0; i < N; i++) { const x = c.dados[i]; charsxp(x === 0 ? null : c.niveis[x - 1]); }
      atributos([rotulo(c)]);
    }
  }
  atributos([
    ['names', () => strsxp(tabela.colunas.map((c) => c.nome))],
    ['class', () => strsxp(['data.frame'])],
    ['row.names', () => { e.i32(INTSXP); e.i32(2); e.i32(NA_INT); e.i32(-N); }],
  ]);
  e.concluir();
  gz.push(new Uint8Array(0), true);
}
