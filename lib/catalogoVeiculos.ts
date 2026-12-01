/**
 * Marcas e modelos sugeridos no cadastro de veículo (dá para digitar qualquer outro).
 * Inclui as marcas chinesas vendidas no Brasil.
 */
export const CATALOGO_VEICULOS: Record<string, string[]> = {
  // Chinesas
  BYD: ['Dolphin', 'Dolphin Mini', 'Dolphin GS', 'Seal', 'Song Pro', 'Song Plus', 'Song Premium', 'King', 'Shark', 'Tan', 'Han', 'Yuan Plus', 'Yuan Pro', 'Seagull', 'Sealion 7'],
  Geely: ['EX5', 'EX5 EM-i', 'EX5 EM-i Ultra', 'EX5 EM-i Pro', 'EX2', 'Galaxy E5', 'Galaxy Starship 7', 'Coolray', 'Monjaro'],
  GWM: ['Haval H6', 'Haval H6 GT', 'Haval H9', 'Haval Jolion', 'Ora 03', 'Tank 300', 'Poer P30', 'Wey 07'],
  'Caoa Chery': ['Tiggo 5x', 'Tiggo 5x Sport', 'Tiggo 7', 'Tiggo 7 Pro', 'Tiggo 8', 'Tiggo 8 Pro PHEV', 'Arrizo 6', 'iCar'],
  Omoda: ['Omoda 5', 'Omoda E5', 'Omoda 7'],
  Jaecoo: ['Jaecoo 7', 'Jaecoo 7 SHS', 'Jaecoo 5'],
  Leapmotor: ['C10', 'C10 REEV', 'B10', 'T03'],
  Zeekr: ['001', '7X', 'X'],
  GAC: ['Aion Y', 'Aion V', 'Aion ES', 'Hyptec HT', 'GS4', 'GS4 PHEV'],
  JAC: ['E-JS1', 'E-JS4', 'E-J7', 'T40', 'T50', 'T60', 'iEV40'],
  Neta: ['Aya', 'X', 'GT'],
  Changan: ['Deepal S07', 'Deepal S05', 'Avatr 11', 'Uni-T'],
  Xpeng: ['G6', 'G9', 'X9'],
  MG: ['MG4', 'MG ZS EV', 'Cyberster'],
  Denza: ['D9', 'B5'],
  // Demais
  Toyota: ['Corolla Cross Hybrid', 'Corolla Hybrid', 'Yaris', 'Hilux', 'SW4', 'RAV4 Hybrid'],
  Honda: ['Civic', 'HR-V', 'City', 'ZR-V', 'CR-V'],
  Hyundai: ['HB20', 'Creta', 'Tucson', 'Kona Hybrid', 'Ioniq 5'],
  Kia: ['Sportage', 'Niro', 'EV5', 'Stonic'],
  Nissan: ['Kicks', 'Versa', 'Sentra', 'Leaf', 'Frontier'],
  Renault: ['Kwid', 'Kwid E-Tech', 'Megane E-Tech', 'Kardian', 'Duster', 'Oroch'],
  Jeep: ['Renegade', 'Compass', 'Compass 4xe', 'Commander'],
  Volkswagen: ['Polo', 'T-Cross', 'Nivus', 'Virtus', 'Taos', 'ID.4'],
  Chevrolet: ['Onix', 'Tracker', 'Spin', 'Equinox EV', 'Bolt EV', 'S10'],
  Fiat: ['Mobi', 'Argo', 'Pulse', 'Fastback', 'Strada', 'Toro', '500e'],
  Peugeot: ['208', 'e-208', '2008', '3008'],
  Citroën: ['C3', 'C3 Aircross', 'Basalt'],
  Ford: ['Ranger', 'Territory', 'Mustang Mach-E', 'Maverick Hybrid'],
  Mitsubishi: ['L200 Triton', 'Eclipse Cross', 'Outlander PHEV'],
  Volvo: ['EX30', 'EX40', 'XC40', 'XC60 Recharge', 'EX90'],
  BMW: ['iX1', 'i4', 'iX', 'X1', '320i'],
  'Mercedes-Benz': ['EQA', 'EQB', 'GLA', 'C 300e'],
  Audi: ['Q4 e-tron', 'Q8 e-tron', 'e-tron GT'],
  Porsche: ['Taycan', 'Macan Electric'],
  Tesla: ['Model 3', 'Model Y'],
  Mini: ['Cooper SE', 'Countryman'],
};

export const MARCAS_VEICULOS = Object.keys(CATALOGO_VEICULOS);

/** Modelos sugeridos para a marca digitada (sem diferenciar maiúsculas); sem marca conhecida, todos. */
export function modelosDaMarca(marca: string): string[] {
  const alvo = marca.trim().toLowerCase();
  const chave = MARCAS_VEICULOS.find((m) => m.toLowerCase() === alvo);
  if (chave) return CATALOGO_VEICULOS[chave];
  const parcial = MARCAS_VEICULOS.filter((m) => alvo && m.toLowerCase().includes(alvo));
  if (parcial.length) return parcial.flatMap((m) => CATALOGO_VEICULOS[m]);
  return Object.values(CATALOGO_VEICULOS).flat();
}
