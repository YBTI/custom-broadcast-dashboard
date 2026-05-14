const fs = require('fs');
let pngToIco = require('png-to-ico');
if (pngToIco.default) {
  pngToIco = pngToIco.default;
}

pngToIco('public/icon.png')
  .then(buf => {
    fs.writeFileSync('public/icon.ico', buf);
    console.log('Conversion successful');
  })
  .catch(console.error);
