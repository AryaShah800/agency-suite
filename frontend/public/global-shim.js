// Some browser builds of Node-era libraries read `global`. Kept in a file, not inline,
// so the Content-Security-Policy can forbid inline scripts.
if (typeof global === 'undefined') {
  var global = window;
}
