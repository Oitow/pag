// Eingravierte Silhouetten für die Startwahl. Nur während der Auswahl im DOM.
// Ein gemeinsamer Umriss pro Waldsaum, keine Einzelobjekte im Spiel.
import { rng } from '../../../engine/core/rng.js';
export function panorama() {
  const r=rng(297);
  function wald(farbe,linie,hoehe) {
    let d='M0 400';
    for(let i=1;i<linie.length;i++) {
      const [x,y]=linie[i-1],[u,v]=linie[i];
      for(let j=x;j<u;j+=Math.max(2,hoehe*.14)) {
        const h=hoehe*(.36+r()*.94),b=y+(v-y)*(j-x)/(u-x),k=h*(.12+r()*.08);
        const punkt=(a,t)=>'L'+(j+a*k).toFixed(1)+' '+(b-t*h).toFixed(1);
        d+=punkt(-1,0)+punkt(-.4,.31)+punkt(-.79,.25)+punkt(-.29,.57)+punkt(-.55,.48)+punkt(0,1)+punkt(.44,.55)+punkt(.26,.58)+punkt(.78,.28)+punkt(.42,.34)+punkt(1,0);
      }
    }
    return '<path fill="'+farbe+'" d="'+d+'L1200 400Z"/>';
  }
  let streifen='';
  for(let i=0;i<130;i++) {
    const y=243+r()*87,x=810+(r()-.5)*(y-195)*2;
    streifen+='M'+(x|0)+' '+(y|0)+'h'+(2+r()*22|0);
  }
  return `<svg class="weite" viewBox="0 0 1200 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
   <linearGradient id="wgHimmel" x2="0" y2="1"><stop stop-color="#122831"/><stop offset=".34" stop-color="#627977"/><stop offset=".61" stop-color="#f0be82"/></linearGradient>
   <radialGradient id="wgSchein"><stop stop-color="#fff5c8"/><stop offset=".26" stop-color="#ffcf83" stop-opacity=".68"/><stop offset="1" stop-color="#e79d52" stop-opacity="0"/></radialGradient>
   <linearGradient id="wgSee" x2="0" y2="1"><stop stop-color="#dfbb89"/><stop offset=".46" stop-color="#627c75"/><stop offset="1" stop-color="#203d40"/></linearGradient>
  </defs>
  <path fill="url(#wgHimmel)" d="M0 0H1200V400H0Z"/>
  <circle cx="819" cy="169" r="248" fill="url(#wgSchein)"/><circle cx="819" cy="169" r="34" fill="#ffefbd"/>
  <path fill="#f3d09d" opacity=".37" d="m546 132 154-9 12 4 119-1-40 5zm203 36 92-4 17-5 75 4 66 8zm-532-77 122-9 83 11 89 5-176-4z"/>
  <path fill="#887f72" d="M0 237 225 82 433 146 492 98 600 163 646 134 680 166 698 157 774 194 818 211 922 148 1052 167 1200 102V300H0Z"/>
  <path fill="#465e60" d="M0 137 185 107 249 58 310 109 335 101 393 156 439 127 486 158 550 171 629 209 736 224 814 234 887 197 910 170 932 174 1040 74 1070 111 1110 89 1200 127V307H0Z"/>
  <path fill="#b7afa0" d="M165 124 249 58 310 109 267 90 279 119 239 82 218 109 225 91ZM933 174 1040 74 1070 111 1046 98 1026 137 1029 108 998 146 1003 125Z"/>
  <path fill="#27464a" d="M0 96 205 151 341 155 446 192 559 205 634 228 740 237H1200V400H0Z"/>
  ${wald('#304d4d',[[0,133],[340,168],[560,225],[790,252],[940,214],[1200,152]],15)}
  <path fill="url(#wgSee)" d="M0 241H1200V400H0Z"/>
  <path d="${streifen}" stroke="#ffe0a2" stroke-opacity=".54" stroke-width="1.25"/>
  <path fill="#1a3436" d="M0 255 360 202 480 222 563 263 702 274 544 284 300 278 0 316ZM1200 185 1051 193 954 222 892 246 818 259 1000 261 1200 297Z"/>
  <g fill="#203638"><path d="M930 239v-42h-3l11-25 11 25h-3v40m-30 6v-27l9-10 8 10v22m15-3v-27l6-9 7 9v20"/><path fill="#f7cf80" d="M936 202h3v7h-3zM920 218h3v4h-3z"/></g>
  <path fill="none" stroke="#1b3031" stroke-width="2.4" d="M718 112q6-2 12 5 1-7 11-9m-45 19q5-1 8 4 1-5 8-7m34-37q7 0 11 5 4-8 12-9"/>
  ${wald('#132d30',[[0,185],[245,216],[381,260],[502,305],[692,355],[838,367],[995,287],[1200,177]],46)}
  ${wald('#0b2023',[[0,126],[213,249],[323,301],[618,386],[883,399],[1102,310],[1200,276]],88)}
  </svg>`;
}
