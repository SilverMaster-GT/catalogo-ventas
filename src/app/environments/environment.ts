export const environment = {
  firebase: {
    apiKey: 'AIzaSyArH73UjXJP81e-NyUcWGEyKArtAGbyyj0',
    authDomain: 'test1-d6268.firebaseapp.com',
    projectId: 'test1-d6268',
    storageBucket: 'test1-d6268.firebasestorage.app',
    messagingSenderId: '989123006613',
    appId: '1:989123006613:web:9fc8033cc862fab68a0b9c',
  },
};

export const isFirebaseConfigured = Boolean(
  environment.firebase.apiKey && environment.firebase.projectId && environment.firebase.appId,
);
