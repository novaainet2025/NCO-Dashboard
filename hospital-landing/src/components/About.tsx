import { motion } from 'framer-motion'
import { Award, Users, Building2, Target, CheckCircle, TrendingUp, HeartHandshake } from 'lucide-react'

const About = () => {
  const features = [
    {
      icon: Award,
      title: '인증받은 의료진',
      description: '국제 의료 인증을 받은 전문의들이 최상의 진료를 제공합니다',
      stat: 'JCI 인증',
    },
    {
      icon: Building2,
      title: '최신 의료 장비',
      description: '최첨단 의료 장비로 정확한 진단과 효과적인 치료가 가능합니다',
      stat: '최신 장비',
    },
    {
      icon: Users,
      title: '환자 중심 서비스',
      description: '환자의 편의와 안전을 최우선으로 하는 맞춤형 의료 서비스',
      stat: '100% 만족',
    },
    {
      icon: Target,
      title: '지속적 개선',
      description: '의료 서비스 품질 향상을 위한 지속적인 연구와 개선 활동',
      stat: '연간 개선',
    },
  ]

  const achievements = [
    { value: '30+', label: '년 경력', icon: TrendingUp },
    { value: '100K+', label: '연간 환자', icon: Users },
    { value: '50+', label: '전문의', icon: Award },
    { value: '15+', label: '진료과목', icon: Building2 },
  ]

  return (
    <section id="about" className="py-32 bg-surface/20 relative overflow-hidden">
      {/* Enhanced Background Pattern */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 opacity-[0.03]">
          <div className="absolute top-0 left-0 w-full h-full bg-[linear-gradient(45deg,transparent_25%,rgba(158,127,255,0.1)_50%,transparent_75%)] bg-[length:30px_30px]" />
        </div>
        <div className="absolute top-1/4 right-0 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 left-0 w-96 h-96 bg-accent/10 rounded-full blur-3xl" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          {/* Left Content */}
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-100px' }}
            transition={{ duration: 0.8 }}
            className="space-y-8"
          >
            <div className="inline-block px-6 py-3 bg-primary/10 rounded-full border border-primary/20">
              <span className="text-primary font-bold text-sm uppercase tracking-wider">병원소개</span>
            </div>
            
            <h2 className="text-5xl md:text-6xl font-bold text-text leading-tight">
              환자 중심의
              <br />
              <span className="bg-gradient-to-r from-primary via-accent to-secondary bg-clip-text text-transparent">
                최고의 의료 서비스
              </span>
            </h2>
            
            <div className="space-y-4 text-lg text-textSecondary leading-relaxed">
              <p>
                메디컬 센터는 <span className="text-text font-semibold">1990년 설립</span> 이래 환자 중심의 의료 서비스를 제공하며,
                최신 의료 기술과 경험 많은 전문의가 함께하는 신뢰할 수 있는 병원입니다.
              </p>
              <p>
                우리는 단순한 치료를 넘어 환자의 전인적인 건강 회복을 위해 노력하며,
                지속적인 의료 서비스 개선을 통해 지역사회 건강 증진에 기여하고 있습니다.
              </p>
            </div>

            {/* Enhanced Stats */}
            <div className="grid grid-cols-2 gap-4 pt-8">
              {achievements.map((achievement, index) => (
                <motion.div
                  key={achievement.label}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.1, duration: 0.5 }}
                  whileHover={{ 
                    scale: 1.05,
                    y: -5,
                    transition: { type: 'spring', stiffness: 300 }
                  }}
                  className="group relative p-6 bg-background rounded-2xl border border-border hover:border-primary/50 transition-all shadow-lg hover:shadow-xl"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-accent/5 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity" />
                  <div className="relative z-10">
                    <achievement.icon className="w-8 h-8 text-primary mb-3" />
                    <div className="text-4xl font-bold text-text mb-1 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                      {achievement.value}
                    </div>
                    <div className="text-sm text-textSecondary font-medium">{achievement.label}</div>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Trust Badge */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.5, duration: 0.5 }}
              className="flex items-center space-x-4 p-6 bg-gradient-to-r from-primary/10 to-accent/10 rounded-2xl border border-primary/20"
            >
              <div className="w-12 h-12 bg-gradient-to-br from-primary to-accent rounded-xl flex items-center justify-center">
                <HeartHandshake className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="text-text font-bold mb-1">신뢰할 수 있는 의료 서비스</div>
                <div className="text-sm text-textSecondary">30년 이상의 경험과 전문성</div>
              </div>
            </motion.div>
          </motion.div>

          {/* Right Image & Features */}
          <motion.div
            initial={{ opacity: 0, x: 50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-100px' }}
            transition={{ duration: 0.8 }}
            className="relative"
          >
            {/* Enhanced Image Container */}
            <motion.div
              whileHover={{ scale: 1.02 }}
              transition={{ duration: 0.5 }}
              className="relative rounded-3xl overflow-hidden aspect-[4/3] mb-8 shadow-2xl"
            >
              <img
                src="https://images.pexels.com/photos/263402/pexels-photo-263402.jpeg?auto=compress&cs=tinysrgb&w=1200"
                alt="병원 내부"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/40 to-transparent" />
              
              {/* Floating Badge */}
              <motion.div
                initial={{ opacity: 0, scale: 0.8, y: 20 }}
                whileInView={{ opacity: 1, scale: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.5, duration: 0.5 }}
                whileHover={{ scale: 1.05, y: -5 }}
                className="absolute bottom-8 left-8 right-8 p-6 bg-surface/95 backdrop-blur-md rounded-2xl border border-primary/30 shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-3xl font-bold text-text mb-1">JCI 인증</div>
                    <div className="text-sm text-textSecondary">국제 의료기관 인증 획득</div>
                    <div className="flex items-center space-x-2 mt-2">
                      {[...Array(5)].map((_, i) => (
                        <CheckCircle key={i} className="w-4 h-4 text-success" />
                      ))}
                    </div>
                  </div>
                  <motion.div
                    animate={{ rotate: [0, 10, -10, 0] }}
                    transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
                  >
                    <Award className="w-12 h-12 text-primary" />
                  </motion.div>
                </div>
              </motion.div>
            </motion.div>

            {/* Enhanced Features Grid */}
            <div className="grid grid-cols-2 gap-4">
              {features.map((feature, index) => (
                <motion.div
                  key={feature.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.6 + index * 0.1, duration: 0.5 }}
                  whileHover={{ 
                    scale: 1.05, 
                    y: -8,
                    transition: { type: 'spring', stiffness: 300 }
                  }}
                  className="group relative p-6 bg-background rounded-2xl border border-border hover:border-primary/50 transition-all shadow-lg hover:shadow-xl"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-accent/5 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity" />
                  <div className="relative z-10">
                    <div className="flex items-center justify-between mb-3">
                      <feature.icon className="w-8 h-8 text-primary" />
                      <span className="text-xs font-semibold text-primary bg-primary/10 px-2 py-1 rounded-lg">
                        {feature.stat}
                      </span>
                    </div>
                    <h3 className="font-bold text-text mb-2 text-lg">{feature.title}</h3>
                    <p className="text-sm text-textSecondary leading-relaxed">{feature.description}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}

export default About
