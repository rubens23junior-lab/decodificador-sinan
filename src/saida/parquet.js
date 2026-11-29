// Saída em Parquet: formato compacto e rápido para dados grandes, aberto pelo R
// (pacotes arrow ou nanoparquet), pelo Python (pandas, polars) e por outros
// programas. Cada rótulo repetido é guardado uma vez só (dicionário), e as
// colunas têm tipo: datas como datas e idade_anos como número.
//
// Grava em fluxo, em blocos de linhas, para não precisar do arquivo inteiro
// na memória. Usa a biblioteca hyparquet-writer (licença MIT), que vai dentro
// do pacote do programa: nada é baixado da internet.

import { ByteWriter, ParquetWriter } from 'hyparquet-writer';
import { diasDesde1970, nomesSeguros, numeroOuNulo } from './tipada.js';

const LINHAS_POR_BLOCO = 50000;

/**
 * @param {{cabecalho: string, rotulo?: string, dado?: string}[]} colunas
 * @param {(pedaco: Uint8Array) => void} aoSaida
 * @param {{criadoPor?: string, metadados?: {key: string, value: string}[]}} [opcoes]
 */
export function criarParquetEmFluxo(colunas, aoSaida, { criadoPor = 'Decodificador de notificações do SINAN', metadados = [] } = {}) {
  const nomes = nomesSeguros(colunas.map((c) => c.cabecalho));
  const tipos = colunas.map((c) => c.dado ?? 'texto');
  const schema = [{ name: 'root', num_children: colunas.length }];
  tipos.forEach((t, k) => {
    const base = { name: nomes[k], repetition_type: 'OPTIONAL' };
    if (t === 'data') schema.push({ ...base, type: 'INT32', converted_type: 'DATE' });
    else if (t === 'numero') schema.push({ ...base, type: 'DOUBLE' });
    else schema.push({ ...base, type: 'BYTE_ARRAY', converted_type: 'UTF8' });
  });

  // Escritor que entrega os bytes ao destino ao fim de cada bloco de linhas.
  const escritor = new ByteWriter(1 << 20);
  escritor.flush = () => {
    if (escritor.index > 0) aoSaida(new Uint8Array(escritor.buffer, 0, escritor.index).slice());
    escritor.index = 0;
  };
  escritor.finish = escritor.flush;

  // Rótulos legíveis de cada coluna, guardados nos metadados do arquivo.
  const rotulos = JSON.stringify(Object.fromEntries(nomes.map((n, k) => [n, colunas[k].rotulo ?? colunas[k].cabecalho])));
  const pw = new ParquetWriter({
    writer: escritor,
    schema,
    createdBy: criadoPor,
    kvMetadata: [{ key: 'rotulos_das_colunas', value: rotulos }, ...metadados],
  });

  let bloco = colunas.map(() => []);
  let n = 0;
  let datasInvalidas = 0;

  function gravarBloco() {
    if (n === 0) return;
    pw.write({ columnData: nomes.map((name, k) => ({ name, data: bloco[k] })), rowGroupSize: n });
    bloco = colunas.map(() => []);
    n = 0;
  }

  return {
    nomes,
    /** @param {(string|number|null)[]} valores */
    linha(valores) {
      for (let k = 0; k < tipos.length; k++) {
        const v = valores[k];
        if (tipos[k] === 'data') {
          const d = diasDesde1970(v);
          if (d === null && v !== null && v !== undefined && v !== '') datasInvalidas++;
          bloco[k].push(d);
        } else if (tipos[k] === 'numero') {
          bloco[k].push(numeroOuNulo(v));
        } else {
          bloco[k].push(v === null || v === undefined || v === '' ? null : String(v));
        }
      }
      if (++n >= LINHAS_POR_BLOCO) gravarBloco();
    },
    /** @returns {{datasInvalidas: number}} */
    finalizar() {
      gravarBloco();
      pw.finish();
      return { datasInvalidas };
    },
  };
}
