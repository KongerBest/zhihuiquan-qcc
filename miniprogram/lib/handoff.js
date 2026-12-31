// In-memory only. Do not place names or titles in navigation URLs.
let record=null
function send(value){record=value}
function take(){const x=record;record=null;return x}
module.exports={send,take}
