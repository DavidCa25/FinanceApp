/** Script de Scriptable para el widget de Nido (pantalla de inicio de iPhone). */
export const widgetScript = (
  apiUrl: string,
  siteUrl: string,
): string => `// Nido · widget de pantalla de inicio
const URL = '${apiUrl}/widget';
const KEY = 'TU_CLAVE';

const request = new Request(URL);
request.headers = { Authorization: 'Bearer ' + KEY };
const data = await request.loadJSON();
const money = (value) => '$' + Math.round(value).toLocaleString('es-MX');

const widget = new ListWidget();
widget.backgroundColor = new Color('#0F1115');
widget.url = '${siteUrl}/consejero';
const title = widget.addText('Hoy pueden gastar');
title.textColor = new Color('#AEB4BE');
title.font = Font.mediumSystemFont(12);
const amount = widget.addText(money(data.dailyAllowance));
amount.textColor = new Color('#C8F65A');
amount.font = Font.boldSystemFont(28);
const left = widget.addText(money(data.available) + ' · ' + data.daysLeft + ' días');
left.textColor = Color.white();
left.font = Font.systemFont(12);
widget.addSpacer(8);
const tip = widget.addText('💡 ' + data.tip.title);
tip.textColor = Color.white();
tip.font = Font.semiboldSystemFont(13);
tip.lineLimit = 2;
const action = widget.addText(data.tip.action);
action.textColor = new Color('#AEB4BE');
action.font = Font.systemFont(11);
action.lineLimit = 2;

Script.setWidget(widget);
Script.complete();
`;
