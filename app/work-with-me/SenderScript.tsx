import Script from 'next/script'

// Sender.net universal snippet, pasted exactly as supplied
// (account d2d58c5d809041).
//
// Scoped deliberately. This started life in the root layout, which put it
// on every route including the signed-in app — food logs, cycle tracking,
// bloodwork results. Court wants it nowhere near that: it loads on the
// public Work With Me page only, where prospects are, and nowhere else.
//
// Rendered through next/script rather than a bare <script> because React
// does not execute a <script> tag it creates on the client. A plain inline
// tag would fire on a hard page load but stay silent when someone reaches
// this page by clicking a link from elsewhere on the site, which is how
// most visitors will arrive. next/script runs it either way, once, keyed
// on the id.
const SENDER_SCRIPT = `  (function (s, e, n, d, er) {    s['Sender'] = er;    s[er] = s[er] || function () {      (s[er].q = s[er].q || []).push(arguments)    }, s[er].l = 1 * new Date();    s[er].on = function(event, callback) {      s[er].listeners = s[er].listeners || {};      (s[er].listeners[event] = s[er].listeners[event] || []).push(callback);    };    var a = e.createElement(n),        m = e.getElementsByTagName(n)[0];    a.async = 1;    a.src = d;    m.parentNode.insertBefore(a, m)  })(window, document, 'script', 'https://cdn.sender.net/accounts_resources/universal.js', 'sender');  sender('d2d58c5d809041')`

export function SenderScript() {
  return (
    <Script
      id="sender-net"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{ __html: SENDER_SCRIPT }}
    />
  )
}
