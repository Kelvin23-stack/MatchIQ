const v=n=>`rgb(var(--${n}) / <alpha-value>)`
export default {
  content:['./index.html','./*.{js,jsx}'],
  theme:{extend:{colors:{brand:v('brand'),bg:v('bg'),bg2:v('bg2'),card:v('card'),line:v('line'),mute:v('mute'),white:v('fg'),ink:'rgb(8 11 10 / <alpha-value>)',lime:'#A3FF12',flame:v('flame'),gold:v('gold'),sky:v('sky')},fontFamily:{sans:['"Plus Jakarta Sans"','system-ui','sans-serif']},borderRadius:{card:'1.25rem',hero:'1.75rem'},boxShadow:{glow:'0 10px 40px -12px rgb(var(--brand) / .45)',card:'0 1px 0 rgb(255 255 255 / .04) inset, 0 14px 34px -18px rgb(0 0 0 / .7)'}}},
  plugins:[]
}
