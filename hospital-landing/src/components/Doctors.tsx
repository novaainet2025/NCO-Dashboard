import { motion } from 'framer-motion'
import { Linkedin, Mail, Award, Calendar, GraduationCap } from 'lucide-react'
import { useState } from 'react'

const Doctors = () => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

  const doctors = [
    {
      name: '김철수',
      specialty: '심장내과 전문의',
      experience: '20년',
      education: '서울대학교 의과대학',
      image: 'https://images.pexels.com/photos/4173251/pexels-photo-4173251.jpeg?auto=compress&cs=tinysrgb&w=600',
      description: '심장 질환 진단 및 치료 전문. 관상동맥 질환, 부정맥 전문',
      achievements: ['대한심장학회 정회원', '연간 수술 500건 이상'],
    },
    {
      name: '이영희',
      specialty: '신경과 전문의',
      experience: '15년',
      education: '연세대학교 의과대학',
      image: 'https://images.pexels.com/photos/4173251/pexels-photo-4173251.jpeg?auto=compress&cs=tinysrgb&w=600',
      description: '뇌졸중 및 치매 전문 치료. 뇌혈관 질환 전문의',
      achievements: ['대한신경과학회 정회원', '뇌졸중 전문 치료'],
    },
    {
      name: '박민수',
      specialty: '정형외과 전문의',
      experience: '18년',
      education: '고려대학교 의과대학',
      image: 'https://images.pexels.com/photos/4173251/pexels-photo-4173251.jpeg?auto=compress&cs=tinysrgb&w=600',
      description: '관절 및 척추 수술 전문. 인공관절 치환술 전문',
      achievements: ['대한정형외과학회 정회원', '관절경 수술 전문'],
    },
    {
      name: '최지은',
      specialty: '산부인과 전문의',
      experience: '12년',
      education: '이화여자대학교 의과대학',
      image: 'https://images.pexels.com/photos/4173251/pexels-photo-4173251.jpeg?auto=compress&cs=tinysrgb&w=600',
      description: '산전 관리 및 출산 전문. 고위험 임신 전문 관리',
      achievements: ['대한산부인과학회 정회원', '연간 분만 300건 이상'],
    },
  ]

  return (
    <section id="doctors" className="py-32 bg-background relative overflow-hidden">
      {/* Enhanced Background Elements */}
      <div className="absolute inset-0">
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-accent/10 rounded-full blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_70%,rgba(158,127,255,0.05),transparent_50%)]" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Enhanced Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.8 }}
          className="text-center mb-20"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="inline-block px-6 py-3 bg-primary/10 rounded-full mb-6 border border-primary/20"
          >
            <span className="text-primary font-bold text-sm uppercase tracking-wider">의료진</span>
          </motion.div>
          <h2 className="text-5xl md:text-6xl lg:text-7xl font-bold text-text mb-6 leading-tight">
            전문 의료진 소개
          </h2>
          <p className="text-xl md:text-2xl text-textSecondary max-w-3xl mx-auto leading-relaxed">
            경험 많은 전문의들이 최상의 의료 서비스를 제공합니다
          </p>
        </motion.div>

        {/* Enhanced Doctors Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {doctors.map((doctor, index) => (
            <motion.div
              key={doctor.name}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-50px' }}
              transition={{ delay: index * 0.1, duration: 0.5 }}
              onHoverStart={() => setHoveredIndex(index)}
              onHoverEnd={() => setHoveredIndex(null)}
              whileHover={{ 
                y: -12,
                transition: { type: 'spring', stiffness: 300, damping: 20 }
              }}
              className="group relative"
            >
              <div className="bg-surface/80 backdrop-blur-sm rounded-3xl overflow-hidden border border-border hover:border-primary/50 transition-all duration-500 shadow-xl hover:shadow-2xl">
                {/* Enhanced Image */}
                <div className="relative aspect-[3/4] overflow-hidden">
                  <motion.img
                    src={doctor.image}
                    alt={doctor.name}
                    className="w-full h-full object-cover"
                    animate={{
                      scale: hoveredIndex === index ? 1.1 : 1,
                    }}
                    transition={{ duration: 0.5 }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  
                  {/* Floating Badge */}
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{
                      opacity: hoveredIndex === index ? 1 : 0,
                      y: hoveredIndex === index ? 0 : 20,
                    }}
                    transition={{ duration: 0.3 }}
                    className="absolute top-4 right-4 px-3 py-1.5 bg-primary/90 backdrop-blur-md rounded-full border border-primary/50"
                  >
                    <div className="flex items-center space-x-1">
                      <Award className="w-4 h-4 text-white" />
                      <span className="text-xs font-semibold text-white">전문의</span>
                    </div>
                  </motion.div>
                  
                  {/* Social Links */}
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{
                      opacity: hoveredIndex === index ? 1 : 0,
                      y: hoveredIndex === index ? 0 : 20,
                    }}
                    transition={{ duration: 0.3, delay: 0.1 }}
                    className="absolute bottom-6 left-1/2 transform -translate-x-1/2 flex space-x-3"
                  >
                    <motion.a
                      href="#"
                      whileHover={{ scale: 1.1, y: -2 }}
                      whileTap={{ scale: 0.9 }}
                      className="w-12 h-12 bg-primary rounded-full flex items-center justify-center text-white shadow-lg hover:shadow-xl transition-all"
                      aria-label="LinkedIn"
                    >
                      <Linkedin className="w-5 h-5" />
                    </motion.a>
                    <motion.a
                      href="#"
                      whileHover={{ scale: 1.1, y: -2 }}
                      whileTap={{ scale: 0.9 }}
                      className="w-12 h-12 bg-accent rounded-full flex items-center justify-center text-white shadow-lg hover:shadow-xl transition-all"
                      aria-label="Email"
                    >
                      <Mail className="w-5 h-5" />
                    </motion.a>
                  </motion.div>
                </div>

                {/* Enhanced Info */}
                <div className="p-6">
                  <h3 className="text-2xl font-bold text-text mb-2">{doctor.name}</h3>
                  <p className="text-primary font-semibold mb-3 text-lg">{doctor.specialty}</p>
                  
                  {/* Education */}
                  <div className="flex items-center space-x-2 mb-3 text-sm text-textSecondary">
                    <GraduationCap className="w-4 h-4" />
                    <span>{doctor.education}</span>
                  </div>
                  
                  <p className="text-sm text-textSecondary mb-4 leading-relaxed">{doctor.description}</p>
                  
                  {/* Achievements */}
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{
                      opacity: hoveredIndex === index ? 1 : 0,
                      height: hoveredIndex === index ? 'auto' : 0,
                    }}
                    transition={{ duration: 0.3 }}
                    className="overflow-hidden mb-4"
                  >
                    <div className="space-y-2 pt-4 border-t border-border">
                      {doctor.achievements.map((achievement) => (
                        <div key={achievement} className="flex items-center space-x-2 text-xs text-textSecondary">
                          <div className="w-1.5 h-1.5 bg-primary rounded-full" />
                          <span>{achievement}</span>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                  
                  {/* Experience */}
                  <div className="flex items-center justify-between pt-4 border-t border-border">
                    <div className="flex items-center space-x-2 text-sm text-textSecondary">
                      <Calendar className="w-4 h-4" />
                      <span>경력</span>
                    </div>
                    <span className="text-base font-bold text-text bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                      {doctor.experience}
                    </span>
                  </div>
                </div>
              </div>

              {/* Enhanced Glow Effect */}
              <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-accent/20 rounded-3xl opacity-0 group-hover:opacity-100 blur-2xl -z-10 transition-opacity duration-500" />
            </motion.div>
          ))}
        </div>

        {/* Enhanced CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.5, duration: 0.5 }}
          className="text-center mt-16"
        >
          <motion.a
            href="#contact"
            whileHover={{ 
              scale: 1.05,
              boxShadow: '0 20px 40px rgba(158, 127, 255, 0.3)'
            }}
            whileTap={{ scale: 0.95 }}
            className="inline-flex items-center space-x-3 px-10 py-5 bg-gradient-to-r from-primary to-accent text-white rounded-full font-bold text-lg shadow-2xl shadow-primary/40 hover:shadow-primary/60 transition-all"
          >
            <span>전체 의료진 보기</span>
          </motion.a>
        </motion.div>
      </div>
    </section>
  )
}

export default Doctors
