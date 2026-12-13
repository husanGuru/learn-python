import { HashRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Home } from './pages/Home'
import { TrackPage } from './pages/TrackPage'
import { LessonPage } from './pages/LessonPage'
import { Profile } from './pages/Profile'
import { Playground } from './pages/Playground'
import { Cheatsheet } from './pages/Cheatsheet'
import { Projects, ProjectPage } from './pages/Projects'
import { Review, Exam } from './pages/Practice'
import { Search } from './pages/Search'
import { ImportLink } from './pages/ImportLink'
import { PlanSetup, PlacementTest, ModuleCheck, PlanPage, BridgePage } from './pages/Plan'
import { NotFound } from './pages/NotFound'

// HashRouter: works on GitHub Pages without any 404 redirect tricks.
export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="t/:trackId" element={<TrackPage />} />
          <Route path="t/:trackId/cheatsheet" element={<Cheatsheet />} />
          <Route path="import/:data" element={<ImportLink />} />
          <Route path="plan" element={<PlanPage />} />
          <Route path="plan/setup" element={<PlanSetup />} />
          <Route path="plan/test" element={<PlacementTest />} />
          <Route path="plan/check/:trackId/:moduleId" element={<ModuleCheck />} />
          <Route path="bridge/:family" element={<BridgePage />} />
          <Route path="review" element={<Review />} />
          <Route path="search" element={<Search />} />
          <Route path="t/:trackId/exam" element={<Exam />} />
          <Route path="projects" element={<Projects />} />
          <Route path="projects/:slug" element={<ProjectPage />} />
          <Route path="t/:trackId/:slug" element={<LessonPage />} />
          <Route path="playground" element={<Playground />} />
          <Route path="me" element={<Profile />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
