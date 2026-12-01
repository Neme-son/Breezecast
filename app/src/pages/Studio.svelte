<script lang="ts">
  import StudioHeader from '../components/studio/StudioHeader.svelte';
  import MonitorRow from '../components/studio/MonitorRow.svelte';
  import ServiceCard from '../components/studio/ServiceCard.svelte';
  import SlidesCard from '../components/studio/SlidesCard.svelte';
  import ScenesCard from '../components/studio/ScenesCard.svelte';
  import SourcesCard from '../components/studio/SourcesCard.svelte';
  import AudioCard from '../components/studio/AudioCard.svelte';
  import StatusBar from '../components/studio/StatusBar.svelte';
</script>

<div class="studio">
  <StudioHeader />
  <MonitorRow />
  <div class="docks">
    <ServiceCard />
    <SlidesCard />
    <div class="col"><ScenesCard /><SourcesCard /></div>
    <AudioCard />
  </div>
  <StatusBar />
</div>

<style>
  .studio { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 14px; padding: 14px 20px 0; }
  .docks { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(250px, 300px) minmax(0, 1fr) minmax(240px, 280px) minmax(280px, 330px); gap: 14px; }
  .col { display: grid; grid-template-rows: auto minmax(0, 1fr); gap: 14px; min-height: 0; }
  @media (max-width: 1500px) { .docks { grid-template-columns: minmax(230px, 270px) minmax(0, 1fr) minmax(220px, 250px) minmax(250px, 290px); } }
</style>
