"use client";

export default function NativeWelcome({onEnter}:{onEnter:()=>void}) {
 return <main className="loginPage nativeWelcomePage">
  <section className="loginCard nativeWelcomeCard" aria-labelledby="nativeWelcomeTitle">
   <img className="nativeWelcomeLogo" src="/educantay-logo.svg" alt="EducAntay" width="230" height="140"/>
   <h1 id="nativeWelcomeTitle">¡Bienvenido a EducAntay!</h1>
   <p>Tu espacio de trabajo docente con inteligencia artificial, alineado al Currículum Nacional de Chile.</p>
   <ul className="nativeWelcomeFeatures">
    <li>Planificación anual y clase a clase</li>
    <li>Evaluaciones y rúbricas</li>
    <li>Material educativo con IA</li>
    <li>Organización de tus recursos pedagógicos</li>
   </ul>
   <button type="button" className="primary nativeWelcomeEnter" onClick={onEnter}>Ingresar</button>
   <p className="nativeWelcomeAccount">Accede con tu cuenta docente o institucional.</p>
   <footer className="nativeWelcomeFooter"><a href="/privacidad">Política de privacidad</a></footer>
  </section>
 </main>;
}
