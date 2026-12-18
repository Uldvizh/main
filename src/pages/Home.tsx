import { useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Header from "./../components/Header/Header";
import GalleryBar from "../components/GalleryBar/GalleryBar";
import HeroCarousel, { type SlideData } from "../components/HeroCarousel/HeroCarousel";
import Footer from "../components/Footer/Footer";
import PlanPage from "../components/PlanPage/PlanPage";
import slide1 from './../assets/slide1.webp';
import slide2 from './../assets/slide2.webp';
import slide3 from './../assets/slide3.webp';

const Home = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [loadMoreContainer, setLoadMoreContainer] = useState<HTMLDivElement | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const openedInApp = useRef(false);
  const planParam = searchParams.get("plan");
  const isPlanOpen = planParam !== null;

  const openPlan = () => {
    openedInApp.current = true;
    setSearchParams({ plan: "" });
  };
  const closePlan = () => {
    // если планировщик открыт из сайта, «Назад» возвращает на главную; если по ссылке друга, просто убираем параметр
    if (openedInApp.current && window.history.state?.idx > 0) navigate(-1);
    else setSearchParams({}, { replace: true });
  };
  const handleSearchChange = (query: string) => {
    if (!searchQuery.trim() && query.trim()) {
      const gallery = document.getElementById("main2");
      if (gallery && gallery.getBoundingClientRect().top > 0) {
        const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
        gallery.scrollIntoView({ behavior, block: "start" });
      }
    }

    setSearchQuery(query);
  };
  const heroSlides: SlideData[] = [
    {
      id: 1,
      image: slide1,
    },
    {
      id: 2,
      image: slide2,
    },
    {
      id: 3,
      image: slide3,
    }
  ];

  return (
    <div>
      <svg width="0" height="0" style={{ position: 'absolute', pointerEvents: 'none' }}>
        <defs>
          <filter id="liquid-morph" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="3" result="noise" />
            <feDisplacementMap 
              in="SourceGraphic" 
              in2="noise" 
              scale="var(--morph-scale, 0)" 
              xChannelSelector="R" 
              yChannelSelector="G" 
            />
          </filter>
        </defs>
      </svg>

      <main className="main" id="main1">
        <Header searchQuery={searchQuery} onSearchChange={handleSearchChange} onInviteClick={openPlan} />
        <div className="background-canvas">
          <HeroCarousel slides={heroSlides} />
        </div>
      </main>

      <main className="main" id="main2">
        <GalleryBar searchQuery={searchQuery} loadMoreContainer={loadMoreContainer} />
      </main>
      <Footer />
      <div ref={setLoadMoreContainer} />
      {isPlanOpen && (
        <PlanPage
          rawPlan={planParam ?? ""}
          onPlanChange={(encodedPlan) => setSearchParams({ plan: encodedPlan }, { replace: true })}
          onClose={closePlan}
        />
      )}
    </div>
  );
};

export default Home;