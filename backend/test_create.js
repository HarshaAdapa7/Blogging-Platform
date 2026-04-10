require('dotenv').config();
const mongoose = require('mongoose');
const Post = require('./models/Post');
const User = require('./models/User');

const calculateReadingTime = (text) => {
  const wordsPerMinute = 200;
  if(!text) return 1;
  const words = text.split(/\s+/).length;
  return Math.max(1, Math.ceil(words / wordsPerMinute));
};

mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/blogging-platform')
.then(async () => {
    let user = await User.findOne();
    if(!user) {
        user = await User.create({ username: 'test', email: 'test@test.com', password: '123' });
    }
    const post = new Post({
      title: 'cooo', content: '<p>hello</p>', author: user._id, tags: ['py'], status: 'published', coverImage: '', readingTime: calculateReadingTime('<p>hello</p>')
    });
    await post.save();
    console.log("SUCCESS");
    process.exit(0);
})
.catch(err => {
    console.error("ERROR!!", err.stack);
    process.exit(1);
});
