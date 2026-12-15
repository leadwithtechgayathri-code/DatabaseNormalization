import { STORAGE_KEY } from "@/store/keys";

/**
 * Runs before first paint (inlined in <head>) so the saved theme and motion
 * preference apply without a flash. Falls back to the OS setting.
 */
export const preferencesScript = `(function(){try{var d=document.documentElement,s=null;try{s=JSON.parse(localStorage.getItem(${JSON.stringify(
  STORAGE_KEY,
)})||"null")}catch(e){}var st=s&&s.state||{};var t=st.theme||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");d.dataset.theme=t;var m=st.reduceMotion;if(m===true)d.dataset.motion="reduce";else if(m===false)d.dataset.motion="full";}catch(e){}})();`;
