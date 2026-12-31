const test=require("node:test"), assert=require("node:assert/strict"), fs=require("node:fs");
const ts=require("typescript"), React=require("react"), {renderToStaticMarkup}=require("react-dom/server");
function load(file){
 const code=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const mod={exports:{}};new Function("require","exports","module",code)(require,mod.exports,mod);return mod.exports;
}
const {resolveGuestEntry}=load("lib/guest-entry.ts");
test("Android first launch with no session opens welcome instead of login",()=>{
 assert.equal(resolveGuestEntry(true,false,new URLSearchParams()),"native-welcome");
 assert.equal(resolveGuestEntry(true,false,null),"native-welcome");
});
test("explicit Ingresar and existing password recovery, renewal and protected access links go to login",()=>{
 for(const native of [false,true]){
  assert.equal(resolveGuestEntry(native,true,new URLSearchParams()),"login");
  for(const query of ["ingresar=1","resetToken=test","renew=1","ingresar=1&acceso=institucional"])assert.equal(resolveGuestEntry(native,false,new URLSearchParams(query)),"login");
 }
 assert.equal(resolveGuestEntry(false,false,new URLSearchParams()),"web-landing");
});
test("native welcome has an explicit accessible Ingresar button, no login form or payment links",()=>{
 let entered=0;
 const Welcome=load("components/NativeWelcome.tsx").default;
 const tree=Welcome({onEnter:()=>entered++});
 let button;
 function walk(node){if(!React.isValidElement(node))return;if(node.type==="button")button=node;React.Children.forEach(node.props.children,walk);}
 walk(tree);assert.ok(button);button.props.onClick();assert.equal(entered,1);
 const html=renderToStaticMarkup(React.createElement(Welcome,{onEnter:()=>{}}));
 assert.match(html,/Bienvenido a EducAntay/);assert.match(html,/>Ingresar<\/button>/);
 assert.match(html,/href="\/privacidad"/);assert.doesNotMatch(html,/<form|<input|\$9\.990|flow-checkout|Probar gratis/);
});
test("root preserves authenticated routing and offers native navigation back to welcome",()=>{
 const code=fs.readFileSync("app/educantay-client.tsx","utf8");
 assert.match(code,/if\(!user\)\{const params/);
 assert.match(code,/resolveGuestEntry\(nativeApp,showLogin,params\)/);
 assert.match(code,/guestEntry==="native-welcome"\?<NativeWelcome onEnter=\{\(\)=>setShowLogin\(true\)\}/);
 assert.match(code,/Volver a la bienvenida/);
 assert.match(code,/if\(params\?\.get\("ingresar"\)\)window\.location\.replace\("\/"\);else setShowLogin\(false\)/);
 assert.doesNotMatch(code,/nativeApp\|\|showLogin/);
});
