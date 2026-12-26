const path = require('path');
const webpack = require('webpack');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyWebpackPlugin = require('copy-webpack-plugin');
const pkg = require('../package.json');

module.exports = ({ env }) => {
  const isProduction = env === 'production';
  return {
    mode: isProduction ? 'production' : 'development',
    devtool: isProduction ? 'hidden-source-map' : 'inline-source-map',
    entry: { app: path.resolve(__dirname, '..', 'src/index.tsx') },
    output: {
      path: path.resolve(__dirname, '..', 'dist'),
      filename: 'bundle.[name].[contenthash].js',
    },
    module: {
      rules: [
        {
          test: /\.(j|t)sx?$/,
          exclude: /node_modules/,
          loader: 'babel-loader',
          // without it Babel compiles JSX for development, which React's production build cannot run
          options: { envName: isProduction ? 'production' : 'development' },
        },
        { test: /\.css$/, use: ['style-loader', 'css-loader'] },
        { test: /\.(jpg|png)$/, type: 'asset/resource' },
      ],
    },
    plugins: [
      new CopyWebpackPlugin({ patterns: [{ from: path.resolve(__dirname, '..', 'public') }] }),
      new HtmlWebpackPlugin({ template: path.resolve(__dirname, '..', 'template/index.html') }),
      new webpack.DefinePlugin({
        'process.env.APP_VERSION': JSON.stringify(pkg.version),
      }),
    ],
    resolve: { extensions: ['.js', '.ts', '.tsx'] },
    devServer: {
      static: { directory: path.join(__dirname, '..', 'public') },
      port: 8888,
      hot: true,
      open: true,
      historyApiFallback: true,
    },
  };
};
