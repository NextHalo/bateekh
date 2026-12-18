// Tests never touch the network. Any fetch that a test didn't mock fails loudly.
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
global.fetch = jest.fn(() => Promise.reject(new Error('Network disabled in tests')));

// RevenueCat's native SDK isn't available in tests; builds without a key never call it.
jest.mock('react-native-purchases', () => ({ __esModule: true, default: {} }));
