// Biến môi trường tối thiểu cho test: ConfigModule bắt buộc MONGO_URI, nhưng test không kết nối Mongo thật.
process.env.MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:1/analytics-test';
