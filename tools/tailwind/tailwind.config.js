// Statik Tailwind build (cdn.tailwindcss.com o'rniga). Ishga tushirish: bash tools/tailwind/build.sh
module.exports = {
  content: ['index.html', 'js/*.js', 'js/book/*.js'].map(function (p) { return require('path').join(__dirname, '../..', p); }),
  theme: { extend: {
    colors: { agroGreen: '#10B981', darkGreen: '#064E3B', earthBrown: '#78350F' },
    fontFamily: { sans: ['Inter', 'Plus Jakarta Sans', 'sans-serif'], display: ['Plus Jakarta Sans', 'sans-serif'] }
  } }
};
