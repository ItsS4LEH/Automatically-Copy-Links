document.addEventListener("DOMContentLoaded", () => {
  chrome.storage.local.get(["isMonitoring"], (data) => {
    if (data.isMonitoring) {
      document.getElementById("startButton").style.display = "none";
      document.getElementById("stopButton").style.display = "block";
    } else {
      document.getElementById("startButton").style.display = "block";
      document.getElementById("stopButton").style.display = "none";
    }
  });
});

document.getElementById("startButton").addEventListener("click", () => {
  chrome.runtime.sendMessage({ action: "startMonitoring" }, () => {
    document.getElementById("startButton").style.display = "none";
    document.getElementById("stopButton").style.display = "block";

    chrome.storage.local.set({ isMonitoring: true });
  });
});

document.getElementById("stopButton").addEventListener("click", () => {
  chrome.runtime.sendMessage({ action: "stopMonitoring" }, () => {
    document.getElementById("stopButton").style.display = "none";
    document.getElementById("startButton").style.display = "block";

    chrome.storage.local.set({ isMonitoring: false });
  });
});
