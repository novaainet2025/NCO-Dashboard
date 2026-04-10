/**
 * Framer Wallet Template 스타일 재현 예제 컴포넌트
 * 
 * wallettemplate.framer.website의 주요 애니메이션 패턴을 재현한
 * 실전 사용 예제입니다.
 */

import { motion, useScroll, useTransform } from 'framer-motion';
import { useRef } from 'react';
import {
  FramerScrollSection,
  FramerEntranceElement,
  FramerStaggerContainer,
  useFramerScrollAnimation,
} from '@/lib/framer/wallet-template-animations';

// ============================================================================
// Hero 섹션 (스크롤 시 페이드 아웃)
// ============================================================================

export function HeroSection() {
  const containerRef = useRef<HTMLDivElement>(null);
  
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start'],
  });
  
  // 다중 속성 애니메이션
  const opacity = useTransform(scrollYProgress, [0, 0.5], [1, 0]);
  const scale = useTransform(scrollYProgress, [0, 0.5], [1, 0.8]);
  const y = useTransform(scrollYProgress, [0, 1], [0, -200]);
  const blur = useTransform(scrollYProgress, [0, 0.5], [0, 20]);
  
  return (
    <motion.section
      ref={containerRef}
      className="hero-section min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-blue-50 to-white"
      style={{
        opacity,
        scale,
        y,
        filter: `blur(${blur}px)`,
      }}
      initial={{ opacity: 0, y: 50 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: [0.4, 0, 0.2, 1] }}
    >
      <motion.h1
        className="text-6xl font-bold mb-4"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.6 }}
      >
        Welcome to Wallet
      </motion.h1>
      
      <motion.p
        className="text-xl text-gray-600 mb-8"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4, duration: 0.6 }}
      >
        The future of digital payments
      </motion.p>
      
      <motion.button
        className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.6, duration: 0.6 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        Get Started
      </motion.button>
    </motion.section>
  );
}

// ============================================================================
// Features 섹션 (스크롤 시 등장)
// ============================================================================

export function FeaturesSection() {
  return (
    <FramerScrollSection
      config={{
        startOffset: 200,
        endOffset: -200,
        properties: ['opacity', 'y'],
        valueRange: { from: 0, to: 1 },
      }}
      className="features-section py-20 px-4"
    >
      <div className="max-w-6xl mx-auto">
        <h2 className="text-4xl font-bold text-center mb-12">Features</h2>
        
        <FramerStaggerContainer
          staggerDelay={0.1}
          className="grid grid-cols-1 md:grid-cols-3 gap-8"
        >
          {[
            { title: 'Secure', description: 'Bank-level encryption' },
            { title: 'Fast', description: 'Instant transactions' },
            { title: 'Global', description: 'Accepted worldwide' },
          ].map((feature, index) => (
            <motion.div
              key={index}
              className="p-6 bg-white rounded-lg shadow-lg"
              whileHover={{ y: -5, boxShadow: '0 10px 25px rgba(0,0,0,0.1)' }}
              transition={{ duration: 0.3 }}
            >
              <h3 className="text-2xl font-semibold mb-2">{feature.title}</h3>
              <p className="text-gray-600">{feature.description}</p>
            </motion.div>
          ))}
        </FramerStaggerContainer>
      </div>
    </FramerScrollSection>
  );
}

// ============================================================================
// Parallax 배경 섹션
// ============================================================================

export function ParallaxSection() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  });
  
  // 배경이 느리게 움직임 (Parallax 효과)
  const backgroundY = useTransform(scrollYProgress, [0, 1], ['0%', '50%']);
  
  // 콘텐츠는 정상 속도로 스크롤
  const contentY = useTransform(scrollYProgress, [0, 1], ['0%', '-20%']);
  
  return (
    <section
      ref={containerRef}
      className="parallax-section relative h-screen overflow-hidden"
    >
      {/* 배경 레이어 */}
      <motion.div
        className="absolute inset-0 bg-gradient-to-r from-purple-500 to-pink-500"
        style={{
          y: backgroundY,
          scale: 1.2, // 확대하여 움직임 강조
        }}
      />
      
      {/* 콘텐츠 레이어 */}
      <motion.div
        className="relative z-10 flex items-center justify-center h-full"
        style={{ y: contentY }}
      >
        <div className="text-center text-white">
          <h2 className="text-5xl font-bold mb-4">Parallax Effect</h2>
          <p className="text-xl">Smooth scrolling experience</p>
        </div>
      </motion.div>
    </section>
  );
}

// ============================================================================
// 카드 그리드 (Stagger 애니메이션)
// ============================================================================

export function CardGrid() {
  const cards = Array.from({ length: 6 }, (_, i) => ({
    id: i,
    title: `Card ${i + 1}`,
    description: `This is card number ${i + 1}`,
  }));
  
  return (
    <section className="card-grid-section py-20 px-4 bg-gray-50">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-4xl font-bold text-center mb-12">Card Grid</h2>
        
        <FramerStaggerContainer
          staggerDelay={0.05}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {cards.map((card) => (
            <motion.div
              key={card.id}
              className="p-6 bg-white rounded-lg shadow-md"
              whileHover={{ scale: 1.05, rotate: 2 }}
              whileTap={{ scale: 0.95 }}
              transition={{ duration: 0.2 }}
            >
              <h3 className="text-xl font-semibold mb-2">{card.title}</h3>
              <p className="text-gray-600">{card.description}</p>
            </motion.div>
          ))}
        </FramerStaggerContainer>
      </div>
    </section>
  );
}

// ============================================================================
// 스크롤 진행도 표시기
// ============================================================================

export function ScrollProgressIndicator() {
  const { scrollYProgress } = useScroll();
  const scaleX = useTransform(scrollYProgress, [0, 1], [0, 1]);
  
  return (
    <motion.div
      className="fixed top-0 left-0 right-0 h-1 bg-blue-600 origin-left z-50"
      style={{ scaleX }}
    />
  );
}

// ============================================================================
// 통합 예제 페이지
// ============================================================================

export function WalletTemplateExample() {
  return (
    <div className="wallet-template-example">
      <ScrollProgressIndicator />
      <HeroSection />
      <FeaturesSection />
      <ParallaxSection />
      <CardGrid />
      
      {/* 추가 섹션들 */}
      <FramerEntranceElement
        config={{
          delay: 500,
          duration: 0.8,
          initial: { opacity: 0, y: 50 },
          animate: { opacity: 1, y: 0 },
        }}
        className="py-20 px-4 text-center"
      >
        <h2 className="text-4xl font-bold mb-4">Final Section</h2>
        <p className="text-gray-600">
          This section uses entrance animation
        </p>
      </FramerEntranceElement>
    </div>
  );
}

// ============================================================================
// 사용 예제: 커스텀 스크롤 애니메이션
// ============================================================================

export function CustomScrollExample() {
  const result = useFramerScrollAnimation({
    startOffset: 100,
    endOffset: -100,
    properties: ['opacity', 'y', 'scale'],
    valueRange: { from: 0, to: 1 },
    ease: [0.4, 0, 0.2, 1],
  });
  const { ref } = result;
  const values = result as Record<string, unknown>;

  return (
    <motion.div
      ref={ref}
      style={{
        opacity: values.opacity as number | undefined,
        y: values.y as number | undefined,
        scale: values.scale as number | undefined,
      }}
      className="p-8 bg-white rounded-lg shadow-lg"
    >
      <h3 className="text-2xl font-bold mb-2">Custom Scroll Animation</h3>
      <p className="text-gray-600">
        This element animates as you scroll
      </p>
    </motion.div>
  );
}
