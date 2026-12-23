import { expect, it } from "vitest";
import { createR } from "../src/index.js";
const assets = {
  treeSitterRuntimeWasm: new URL("../../parser/assets/web-tree-sitter.wasm", import.meta.url),
  rGrammarWasm: new URL("../../parser/assets/tree-sitter-r.wasm", import.meta.url),
};

// GNU R 4.6.1 black-box observations. Each case has its own session: a registered S4 signature
// changes which subscripts every later S4 object evaluates.
it.each([
  [
    "names a missing root variable as GNU R does",
    "e<-function(x)tryCatch(x,error=conditionMessage);c(e(names(nope)[1]<-'a'),e(attr(nope,'k')$b<-1),e(levels(nope$a)[2]<-'a'),e(body(nope)[[1]]<-1),e(names(nope)<-'a'),e(nope$a[1]<-1),e(nope[1]<<-1),e(eval(quote(nope))))",
    [
      "object 'nope' not found",
      "object 'nope' not found",
      "object 'nope' not found",
      "object 'nope' not found",
      "object 'nope' not found",
      "object 'nope' not found",
      "object 'nope' not found",
      "object 'nope' not found",
    ],
  ],
  [
    "evaluates a forwarded omitted subscript that selects an S4 method",
    "setClass('FoA',representation(d='numeric'));setClass('FoB',representation(d='numeric'));setMethod('[','FoB',function(x,i,j,...,drop=TRUE)paste(missing(i),missing(j)));e<-function(x)tryCatch(x,error=conditionMessage);b<-new('FoB',d=1);a<-new('FoA',d=1);f<-function(x,i,j)x[i,j];h<-function(x,i)x[i];g<-function(x,i,j){x[i,j]<-1;'done'};r<-c(f(b,1),h(b));setMethod('[',signature('FoA','numeric','missing'),function(x,i,j,...,drop=TRUE)paste('nm',nargs()));setMethod('[<-',signature('FoA','missing','numeric'),function(x,i,j,...,value)x);r<-c(r,e(f(a,1)),e(f(a,,1)),e(h(a)),a[1,],e(f(b,1)),b[1,],e(g(a,1)),e(g(a,,1)),{a[,1]<-1;'empty'});r",
    [
      "FALSE TRUE",
      "TRUE TRUE",
      'argument "j" is missing, with no default',
      'argument "i" is missing, with no default',
      'argument "i" is missing, with no default',
      "nm 3",
      'argument "j" is missing, with no default',
      "FALSE TRUE",
      'argument "j" is missing, with no default',
      'argument "i" is missing, with no default',
      "empty",
    ],
  ],
  [
    "passes tagged subscripts to the next method by formal",
    "setClass('TgN',representation('matrix'));setMethod('[','TgN',function(x,i,j,...,drop=TRUE)callNextMethod());setMethod('[<-','TgN',function(x,i,j,...,value)callNextMethod());setMethod('[[','TgN',function(x,i,j,...)callNextMethod());x<-new('TgN',matrix(1:6,2));p<-function(v)paste(as.vector(v),collapse=' ');w<-function(f)p(f(x)@.Data);c(p(x[j=2,i=1]),p(x[j=2,]),p(x[,j=2]),p(x[j=2,1]),p(x[2,i=1]),p(x[i=1,]),p(dim(x[j=2,drop=FALSE,i=1])),p(x[[j=2,i=1]]),w(function(x){x[j=2,i=1]<-0L;x}),w(function(x){x[,j=2]<-0L;x}),w(function(x){x[j=2,1]<-0L;x}))",
    [
      "3",
      "1 2 3 4 5 6",
      "3 4",
      "3",
      "3",
      "1 3 5",
      "1 1",
      "3",
      "1 2 0 4 5 6",
      "1 2 0 0 5 6",
      "1 2 0 4 5 6",
    ],
  ],
  [
    "passes arguments the method assigned to the next method",
    "setClass('AsN',representation('matrix'));setMethod('[','AsN',function(x,i,j,...,drop=TRUE){i<-2;callNextMethod()});setMethod('[<-','AsN',function(x,i,j,...,value){value<-value+1L;callNextMethod()});x<-new('AsN',matrix(1:6,2));p<-function(v)paste(as.vector(v),collapse=' ');y<-x;y[1,2]<-0L;c(p(x[1,2]),p(x[,2]),p(x[j=3,i=1]),p(y@.Data))",
    ["4", "3 4", "6", "1 2 1 4 5 6"],
  ],
  [
    "matches the arguments of callNextMethod() by name before the next method reads them",
    "setClass('OrA',representation('matrix'));setClass('OrB',contains='OrA');n<-new('OrB',matrix(1:6,2));p<-function(v)paste(as.vector(v),collapse=' ');A<-function(f)setMethod('[','OrA',f);B<-function(f)setMethod('[','OrB',f);A(function(x,i,j,...,drop=TRUE)paste(missing(i),missing(j),nargs()));B(function(x,i,j,...,drop=TRUE)callNextMethod(i=i,j=j,x=x));r<-c(n[1,2],n[,1],n[2,],n[]);A(function(x,i,j,...,drop=TRUE)callNextMethod());r<-c(r,p(n[1,2]),p(n[,2]),p(n[2,]));B(function(x,i,j,...,drop=TRUE)callNextMethod(drop=FALSE,j=j,i=i,x));r<-c(r,p(dim(n[1,2])),p(n[,2]));setMethod('[<-','OrA',function(x,i,j,...,value)callNextMethod());setMethod('[<-','OrB',function(x,i,j,...,value)callNextMethod(value=value+1L,i=i,j=j,x=x));m<-n;m[1,2]<-9L;n[,3]<-0L;c(r,p(m@.Data),p(n@.Data))",
    [
      "FALSE FALSE 3",
      "TRUE FALSE 3",
      "FALSE TRUE 3",
      "TRUE TRUE 3",
      "3",
      "3 4",
      "2 4 6",
      "1 1",
      "3 4",
      "1 2 10 4 5 6",
      "1 2 3 4 1 1",
    ],
  ],
  [
    "selects an S4 subscript method by position before tags",
    "setClass('PoK',representation(d='numeric'));setMethod('[',c('PoK','numeric','character'),function(x,i,j,...,drop=TRUE)paste('nc',i,j));setMethod('[',c('PoK','character','numeric'),function(x,i,j,...,drop=TRUE)paste('cn',i,j));setMethod('[[',c('PoK','numeric','character'),function(x,i,j,...)paste('nc',i,j));k<-new('PoK',d=1);c(k[1,'a'],k[j=1,i='a'],k[i=1,j='a'],k['a',i=1],k[[j=1,i='a']],k[[j='a',1]])",
    ["nc 1 a", "nc a 1", "nc 1 a", "cn 1 a", "nc a 1", "nc 1 a"],
  ],
  [
    "reports a missing argument only when the function reads it",
    "f<-function(x,o){m<-merge(x,data.frame(a=2:3),by='a',suffixes=c('.x',paste0('.',o)));c(m$a,fivenum(1:3,na.rm=!o),which(c(b=1)>0,useNames=!o),Reduce(`+`,1:3,simplify=!o),as.Date('1970-01-09',optional=!o),as.Date('1970-01-10',format='%Y-%m-%d',tryFormats=!o),diag(1:2,names=!o))};e<-function(x)tryCatch(x,error=conditionMessage);g<-function(o)c(e(fivenum(c(1,NA),na.rm=!o)),e(matrix(1:4,nrow=o+1)),e(which(matrix(TRUE),arr.ind=TRUE,useNames=!o)),e(merge(data.frame(k=1,v=1),data.frame(k=1,v=2),by='k',suffixes=!o)));c(as.character(f(data.frame(a=1:2))),g())",
    [
      "2",
      "1",
      "1.5",
      "2",
      "2.5",
      "3",
      "1",
      "6",
      "8",
      "9",
      "1",
      "0",
      "0",
      "2",
      'argument "o" is missing, with no default',
      'argument "o" is missing, with no default',
      'argument "o" is missing, with no default',
      'argument "o" is missing, with no default',
    ],
  ],
  [
    "reads an optional argument only where it applies",
    "e<-function(x)tryCatch(paste(as.character(x),collapse=' '),error=conditionMessage);(function(o)c(e(symnum(c(TRUE,FALSE),eps=!o,show.max=!o,na=!o)),e(symnum(c(TRUE,NA),na=!o)),e(symnum(0.5,eps=!o)),e(sort.list(c(1L,3L),method=!o)),e(sort.list(c(3,1),method=!o)),e(isClass('numeric',formal=!o)),e(extends('numeric','numeric',fullInfo=!o)),e(extends('numeric','integer',fullInfo=!o)),e(isGeneric('noSuchGeneric',getName=!o)),e(suppressWarnings(packageDescription('noSuchPackage',drop=!o))),e(apropos('^noSuchName$',where=!o)),e(apropos('^lapply$',where=!o))))()",
    [
      "| .",
      'argument "o" is missing, with no default',
      'argument "o" is missing, with no default',
      "1 2",
      'argument "o" is missing, with no default',
      "TRUE",
      "TRUE",
      'argument "o" is missing, with no default',
      "FALSE",
      "NA",
      "",
      'argument "o" is missing, with no default',
    ],
  ],
  [
    "skips options that have nothing to apply to",
    "e<-function(x)tryCatch(paste(unlist(lapply(x,as.character)),collapse=' '),error=conditionMessage);a<-data.frame(a=1:2);b<-data.frame(b=3:4);(function(o)c(e(merge(a,b,by=NULL,all=!o)),e(merge(a,b,by=NULL,all.x=!o,all.y=!o,no.dups=!o,incomparables=!o)),e(merge(a,b,sort=!o)),e(merge(a,data.frame(a=5:6),by=NULL,no.dups=!o)),e(merge(a,data.frame(a=5:6),by=NULL,suffixes=!o)),e(merge(a,a,sort=!o)),e(factor(1:3,levels=1:3,nmax=!o)),e(factor(factor(1:3),nmax=!o)),e(factor(1:3,nmax=!o)),e(is.null(Reduce(`+`,list(),accumulate=!o))),e(is.null(Reduce(`+`,list(),accumulate=TRUE,right=!o))),e(Reduce(`+`,list(),1,right=!o)),e(Reduce(`+`,list(1),right=!o))))()",
    [
      "1 2 1 2 3 3 4 4",
      "1 2 1 2 3 3 4 4",
      "1 2 1 2 3 3 4 4",
      "1 2 1 2 5 5 6 6",
      'argument "o" is missing, with no default',
      'argument "o" is missing, with no default',
      "1 2 3",
      "1 2 3",
      'argument "o" is missing, with no default',
      "TRUE",
      "TRUE",
      "1",
      'argument "o" is missing, with no default',
    ],
  ],
  [
    "names the caller's argument for an omitted data-frame column",
    "e<-function(x)tryCatch(x,error=conditionMessage);d<-data.frame(a=1:2,b=3:4);f<-function(d,col)d[[col]];g<-function(d,col)`[[`(d,col);k<-function(d,...)d[[...]];c(e(f(d)),e(g(d)),e(f(d['a'])),e((function(d,o)f(d,o))(d)),e((function(d,o)g(d,o))(d)),e((function(d,o)k(d,o))(d)),e((function(d,o)d[[o,1]])(d)),e((function(d,o)`[[`(d,1,o))(d)),e(d[[]]),e(d[[,1]]),e((function(d,o){d[[o]]<-2L;d})(d)),e((function(d,o){d[[o]][1]<-2L;d})(d)),e(f(list(1))))",
    [
      'argument "col" is missing, with no default',
      'argument "col" is missing, with no default',
      'argument "col" is missing, with no default',
      'argument "o" is missing, with no default',
      'argument "o" is missing, with no default',
      'argument "o" is missing, with no default',
      'argument "o" is missing, with no default',
      'argument "o" is missing, with no default',
      'argument "i" is missing, with no default',
      'argument "..1" is missing, with no default',
      "missing subscript",
      'argument "o" is missing, with no default',
      "missing subscript",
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

it("returns an S4 object that extends environment as its slots", async () => {
  const runtime = await createR({ execution: "inline", assets });
  try {
    const result = await runtime.evalDetailed(
      "setClass('EnvS',contains='environment',representation(k='numeric'),prototype(k=2));object<-new('EnvS',k=3)",
    );
    expect(result.raw).toMatchObject({ type: "list", names: ["k"] });
    expect(result.value).toEqual([3]);
    expect(await runtime.get("object")).toEqual([3]);
    expect(await runtime.eval("list(1,object)")).toEqual([1, [3]]);
    expect(await runtime.eval("is.environment(object@.xData)")).toBe(true);
    await expect(runtime.eval("new.env()")).rejects.toThrow("cannot cross");
    await expect(runtime.eval("list(.xData=new.env())")).rejects.toThrow("cannot cross");
  } finally {
    await runtime.dispose();
  }
});
