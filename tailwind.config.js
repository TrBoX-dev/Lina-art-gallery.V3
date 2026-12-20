/* Couleurs du site : permettent des classes comme text-ivory/70 ou bg-charcoal/80 */
module.exports = {
  content: ["./index.html", "./js/**/*.js", "./admin/**/*.{html,js}"],
  theme: { extend: { colors: {
    charcoal: '#121212',
    ivory: '#FAF9F6',
    gold: '#ffc400',
  } } },
  plugins: []
};
