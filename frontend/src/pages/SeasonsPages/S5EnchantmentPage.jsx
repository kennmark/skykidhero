import React, { useState, useEffect } from 'react'
import { useSeasonalSpirits } from '../../contexts/SeasonalSpiritsContext'
import { mergeSeasonDisplayMetadata } from '../../utils/seasonMetadataAdapter'
import MapTabHeaderContainer from '../components/MapTabHeaderContainer'
import {
  Tabs,
  TabsHeader,
  TabsBody,
  TabPanel,
  Typography,
} from '@material-tailwind/react'
import SpiritCardContainer from '../components/SpiritCardContainer'
import CardContainer from '../components/CardContainer'
import PageHeaderContainer from '../components/PageHeaderContainer'
import { SideBarContainer } from '../components/SidebarContainer'
import DifficultyCriteria from '../components/DifficultyCriteria'
import { SeasonTabHeader } from '../../data/seasonTabHeader'
import { seasons2020 } from '../../data/seasons'
import ScrollToTop from 'react-scroll-to-top'
import SeasonQuestGiver from '../components/SeasonQuestGiver'
import { SeasonGuidesData } from '../../data/seasonGuidesData'

const S5EnchantmentPage = () => {
  const [activeTab, setActiveTab] = useState('info')
  const {
    id,
    name: legacyName,
    time_duration: legacyTimeDuration,
    spirit_num,
    map_shrine,
    wl_num,
    icon_route: legacyIconRoute,
    quick_info: legacyQuickInfo,
    season_spirits,
    winged_lights,
    map_shrines,
  } = seasons2020[1]

  const {
    seasonSpirits: resolvedSeasonSpirits,
    seasonMetadata,
  } = useSeasonalSpirits()

  const {
    name,
    time_duration,
    icon_route,
    quick_info,
  } = mergeSeasonDisplayMetadata(
    {
      name: legacyName,
      time_duration: legacyTimeDuration,
      icon_route: legacyIconRoute,
      quick_info: legacyQuickInfo,
    },
    seasonMetadata,
  )
  const displaySeasonSpirits =
    resolvedSeasonSpirits.length > 0
      ? resolvedSeasonSpirits
      : season_spirits

  const [checkedSpirits, setCheckedSpirits] = useState(() => {
    const saved = localStorage.getItem('checkedSpirits')
    const initialValue = JSON.parse(saved) || {} // Default to empty object if no saved data
    return initialValue
  })
  // console.log({ checkedSpirits })

  useEffect(() => {
    localStorage.setItem('checkedSpirits', JSON.stringify(checkedSpirits))
  }, [checkedSpirits])

  const handleCheckboxChange = (event) => {
    const { name, checked } = event.target
    setCheckedSpirits((prevState) => ({ ...prevState, [name]: checked }))
  }

  return (
    <div className="flex justify-center">
      <div>
        <SideBarContainer />
      </div>
      <div className="justify-start w-full">
        <PageHeaderContainer
          seasonId={id}
          imgUrl={icon_route}
          alt={name}
          height={25}
          width={75}
          title={name}
          mapIntro={
            'This winter-themed season follows a troupe of traveling performers who have been scattered across the kingdoms of Sky and need your help to get the show started.'
          }
        />
        <Tabs id="custom-animation" value={activeTab}>
          <TabsHeader className="bg-[#233d4d] flex items-center">
            {SeasonTabHeader.map((headerTab, index) => {
              return (
                <MapTabHeaderContainer
                  {...headerTab}
                  activeTab={activeTab}
                  setActiveTab={setActiveTab}
                  key={index}
                />
              )
            })}
          </TabsHeader>
          <TabsBody
            animate={{
              initial: { y: 250 },
              mount: { y: 0 },
              unmount: { y: 250 },
            }}
            key={activeTab}
          >
            <TabPanel key={activeTab} value={activeTab}>
              {activeTab === 'info' && (
                <div className="text-gray-100 pb-5">
                  <Typography>
                    {quick_info} Nagsimula ito noong {time_duration}. May{' '}
                    {spirit_num} na spirits sa season na ito at{' '}
                    {wl_num ? 'May ' + wl_num : '(0) o walang winged light '}
                    &nbsp;winged lights dito. Sa season na ito ay
                    {map_shrine
                      ? ' may ' + map_shrine
                      : ' (0) o walang map shrine'}{' '}
                    map shrine(s) dito.
                  </Typography>{' '}
                  <br />
                  <Typography>
                    Ang Forgotten Ark ay nasa Golden Wasteland, Pumasok sa
                    mapang ito at pagkalapag sa Broken Temple Area ay lumipad
                    gawing kanan patungo sa docking area at sumakay sa bangka.
                  </Typography>
                  <SeasonQuestGiver 
                    {...SeasonGuidesData[2]}
                    icon_route={icon_route}
                  />
                </div>
              )}

              <div className="flex flex-wrap justify-center gap-3">
                {activeTab === 'season_spirits' &&
                  displaySeasonSpirits?.map((spirit) => {
                    return (
                      <SpiritCardContainer
                        {...spirit}
                        icon_route={icon_route}
                        key={spirit.spirit_id}
                        season={name}
                        checkedSpirits={checkedSpirits}
                        handleCheckboxChange={handleCheckboxChange}
                      />
                    )
                  })}
                {activeTab === 'winged_lights' &&
                  winged_lights?.map((wingedLight) => {
                    return (
                      <CardContainer
                        label={wingedLight.wl_label}
                        location={wingedLight.wl_location}
                        url={wingedLight.wl_url}
                        key={wingedLight.wl_label}
                      />
                    )
                  })}
                {activeTab === 'map_shrines' &&
                  map_shrines?.map((mapShrine) => {
                    return (
                      <CardContainer
                        label={mapShrine.shrine_label}
                        location={mapShrine.shrine_location}
                        url={mapShrine.shrine_url}
                        key={mapShrine.shrine_label}
                      />
                    )
                  })}
              </div>
            </TabPanel>
          </TabsBody>
        </Tabs>
        <div className="w-full">
          <DifficultyCriteria />
        </div>
      </div>
      <ScrollToTop smooth className="scrollToTop" />
    </div>
  )
}

export default S5EnchantmentPage
