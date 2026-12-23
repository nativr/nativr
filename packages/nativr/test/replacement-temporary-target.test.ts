import { expect, it } from "vitest";
import { createR } from "../src/index.js";
const assets = {
  treeSitterRuntimeWasm: new URL("../../parser/assets/web-tree-sitter.wasm", import.meta.url),
  rGrammarWasm: new URL("../../parser/assets/tree-sitter-r.wasm", import.meta.url),
};

// GNU R 4.6.1 black-box observations, from assignments that run uncompiled.
it.each([
  [
    "evaluates a getter's own argument again during nested assignment",
    "zg<-function(x)eval(substitute(x),parent.frame())$z;`zg<-`<-function(x,value){x$z<-value;x};ka<-function(x)attr(x,'k');mg<-function(x){m<-match.call();m[[1]]<-quote(ka);eval(m,parent.frame())};`mg<-`<-function(x,value){attr(x,'k')<-value;x};ng<-function(x)get(deparse(substitute(x)),envir=parent.frame())$z;`ng<-`<-`zg<-`;p<-function(v)paste(v,collapse=' ');x<-list(z=1:3);zg(x)[2]<-9L;ng(x)[3]<-7L;y<-structure(1,k=1:3);mg(y)[2]<-9L;l<-list(q=list(z=1:3));zg(l$q)[1]<-5L;setClass('ZgS',representation(z='numeric'));sg<-function(x)eval.parent(substitute(x@z));`sg<-`<-function(x,value){x@z<-value;x};a<-new('ZgS',z=c(1,2));sg(a)[1]<-5;c(p(x$z),p(attr(y,'k')),p(l$q$z),p(a@z))",
    ["1 9 7", "1 9 3", "5 2 3", "5 2"],
  ],
  [
    "evaluates a method's own target again during assignment",
    "`[<-.kw`<-function(x,i,value){v<-eval(substitute(x),parent.frame());y<-unclass(v);y[i]<-value;structure(y,class='kw')};`[[.kr`<-function(x,i){n<-substitute(x);unclass(eval(n,parent.frame()))[[i]]};`$<-.kd`<-function(x,name,value){v<-unclass(eval.parent(substitute(x)));v[[name]]<-value;structure(v,class='kd')};`names<-.kn`<-function(x,value){v<-unclass(eval.parent(substitute(x)));names(v)<-toupper(value);structure(v,class='kn')};p<-function(v)paste(unclass(v),collapse=' ');l<-list(q=structure(1:3,class='kw'));l$q[2]<-9L;w<-l$q;w[1]<-4L;r<-structure(list(a=1:3),class='kr');r[['a']][2]<-9L;d<-structure(list(a=1),class='kd');d$b<-3:4;d$b[2]<-9L;n<-structure(1:2,class='kn');names(n)<-c('a','b');names(n)[2]<-'zz';c(p(l$q),p(w),p(r[['a']]),p(unclass(d)$b),p(names(n)))",
    ["1 9 3", "4 9 3", "1 9 3", "3 9", "A ZZ"],
  ],
  [
    "binds the object of each assignment level only while it runs",
    "seen<-character();at<-function(e)seen<<-c(seen,if(exists('*tmp*',envir=e,inherits=FALSE))paste(deparse(get('*tmp*',envir=e)),collapse='')else'none');sh<-function(x){at(parent.frame());x};`sh<-`<-function(x,value){at(parent.frame());value};e<-environment();x<-list(a=list(z=1:2));y<-list(3);sh(sh(x)$a)$z[{sh(y[[1]])<-4;at(e);2}]<-{at(e);7L};at(e);bad<-function(x)stop('no');try(bad(x)[1]<-1,silent=TRUE);at(e);`*tmp*`<-'mine';sh(x)$a<-1;at(e);c(seen,paste(deparse(x),collapse=''),paste(y[[1]]))",
    [
      "none",
      "list(a = list(z = 1:2))",
      "list(z = 1:2)",
      "3",
      "1:2",
      "list(z = 1:2)",
      "list(a = list(z = 1:2))",
      "none",
      "none",
      "list(a = list(z = c(1L, 7L)))",
      "list(a = list(z = c(1L, 7L)))",
      '"mine"',
      "list(a = 1)",
      "4",
    ],
  ],
])("%s", async (_title, code, expected) => {
  const runtime = await createR({ execution: "inline", assets });
  try {
    expect(await runtime.eval(`local({ ${code} })`)).toEqual(expected);
  } finally {
    await runtime.dispose();
  }
});
