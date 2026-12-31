/**
 * O backend usa TIMESTAMP sem fuso: a hora gravada e a hora local da barbearia.
 * Por isso montamos a string na mao - toISOString() converteria para UTC e
 * mudaria o horario (e as vezes o dia).
 */
export function paraDataHoraLocal(dia: Date, hora: string): string {
  return paraDataIso(dia) + 'T' + hora + ':00';
}

/** Data no formato yyyy-MM-dd, que e o que os filtros da API esperam. */
export function paraDataIso(dia: Date): string {
  const mes = String(dia.getMonth() + 1).padStart(2, '0');
  const data = String(dia.getDate()).padStart(2, '0');
  return dia.getFullYear() + '-' + mes + '-' + data;
}

/** "2026-10-05T09:00:00" -> "09:00". Sem criar Date, para nao arrastar fuso. */
export function apenasHora(dataHora: string): string {
  return dataHora.slice(11, 16);
}
