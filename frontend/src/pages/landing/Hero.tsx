import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, ArrowRight } from 'lucide-react';

const Hero: React.FC = () => {
  const [activeSlide, setActiveSlide] = useState(0);

  const slides = [
    {
      title: "El caos de Excel se convierte en predicciones inteligentes",
      desc: "Impulsa tus ventas centralizando tu inventario con nuestra plataforma moderna.",
      img: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?q=80&w=1920&auto=format&fit=crop"
    },
    {
      title: "Potenciado con Gemini AI",
      desc: "Realiza consultas en lenguaje natural: \"¿Cómo van las ventas hoy?\" y obtén respuestas al instante.",
      img: "https://images.unsplash.com/photo-1518770660439-4636190af475?q=80&w=1920&auto=format&fit=crop"
    }
  ];

  const handleNextSlide = () => {
    setActiveSlide((prev) => (prev + 1) % slides.length);
  };

  const handlePrevSlide = () => {
    setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length);
  };

  return (
    <header className="relative h-[650px] overflow-hidden">
      {/* Background Image with Overlay */}
      <div 
        className="absolute inset-0 bg-cover bg-center transition-all duration-700 ease-in-out transform scale-105"
        style={{ backgroundImage: `url('${slides[activeSlide].img}')` }}
      >
        <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-[1px]"></div>
      </div>

      {/* Slide Content */}
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex flex-col justify-center z-10">
        <div className="max-w-2xl space-y-6 animate-in fade-in slide-in-from-bottom-6 duration-500">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-violet-400 bg-violet-500/10 border border-violet-500/20">
            <Sparkles className="w-3.5 h-3.5" /> Innovación y Gestión Comercial
          </span>
          <h1 className="text-4xl sm:text-6xl font-black tracking-tight leading-tight text-white drop-shadow-md">
            {slides[activeSlide].title.split("predicciones inteligentes")[0]}
            {slides[activeSlide].title.split("Gemini AI")[0]}
            {slides[activeSlide].title.includes("predicciones inteligentes") && (
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-amber-500">
                predicciones inteligentes
              </span>
            )}
            {slides[activeSlide].title.includes("Gemini AI") && (
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-amber-500">
                Gemini AI
              </span>
            )}
          </h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-xl font-medium">
            {slides[activeSlide].desc}
          </p>
          <div className="flex flex-wrap gap-4 pt-4">
            <a
              href="#contacto"
              className="px-6 py-3.5 text-sm font-black text-white bg-violet-650 hover:bg-violet-600 rounded-xl transition-all hover:scale-105 active:scale-95 shadow-lg shadow-violet-650/30 flex items-center justify-center cursor-pointer"
            >
              Contáctanos
            </a>
            <Link
              to="/login"
              className="px-6 py-3.5 text-sm font-black text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-xl transition-all hover:scale-105 active:scale-95 shadow-lg shadow-amber-500/20 flex items-center gap-2 justify-center"
            >
              Probar Demo
              <ArrowRight className="w-4 h-4 text-slate-950" />
            </Link>
          </div>
        </div>
      </div>

      {/* Carousel Controls */}
      <button 
        onClick={handlePrevSlide}
        className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-slate-900/60 hover:bg-slate-900/90 text-white flex items-center justify-center border border-slate-750 transition-colors cursor-pointer"
      >
        ‹
      </button>
      <button 
        onClick={handleNextSlide}
        className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-slate-900/60 hover:bg-slate-900/90 text-white flex items-center justify-center border border-slate-750 transition-colors cursor-pointer"
      >
        ›
      </button>
    </header>
  );
};

export default Hero;
