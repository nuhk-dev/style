import { emailStyle } from "@nuhk-dev/style/email";
const re = /["']/g;
export const footer = '<p style="' + emailStyle("footer") + '">bye</p>';
export const body = `<body style="${emailStyle("body")}">`;
export const safe = (s) => s.replace(re, "&#39;");
